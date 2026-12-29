import { icon as iconSvg } from "./icons.js";
import { setNavigationExpanded, resizeNavigation } from "./navigationMotion.js";
import { routeVisible, operationVisible } from '../engine/presentationPreferences.js';

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === "class") node.className = v;
    else if (k === "html") node.innerHTML = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else if (v !== null && v !== undefined && v !== false) node.setAttribute(k, v === true ? "" : v);
  }
  for (const child of children) {
    if (child == null) continue;
    node.append(child.nodeType ? child : document.createTextNode(child));
  }
  return node;
}

function msym(name, cls = "") {
  const span = el("span", { class: cls ? "msym " + cls : "msym" });
  span.innerHTML = iconSvg(name);
  return span;
}

function keyBtn(fn) {
  return {
    role: "button",
    tabindex: "0",
    onkeydown: (e) => {
      if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
        e.preventDefault();
        fn(e);
      }
    },
  };
}

function defaultIsCountedOp(op) {
  return !!op && op.id !== "cryptoTryAll" && !op.__virtual && !op.virtual && !op.referenceOnly;
}

/**
 * Incremental sidebar navigation controller.
 * Keeps top-level nodes stable across view/op switches and caches category
 * sub-lists lazily on first expand so op switching causes zero nav rebuilds.
 */
export function createSideNav(deps) {
  const {
    navEl,
    wsEl,
    state,
    getCats,
    opsByCat,
    familyGroup,
    getOp,
    isCountedOp = defaultIsCountedOp,
    isHotOp,
    getHotMeta,
    t,
    tl,
    catName,
    opName,
    familyName,
    getLocale,
    loadFavorites,
    openFavMenu,
    showFavoriteMenu,
    onFavoritesChanged,
    selectOp,
    goHome,
    goRecipe,
    goGm,
    goInspect,
    goCodeImg,
    goQuickConv,
    goAudit,
    goGmEval,
    navLinkClick,
    recipeAwareClick,
    recipeOpDoubleClick,
    recipeFamilyDoubleClick,
    quickAddOp,
    quickAddFamily,
    attachTouchDragToRecipe,
    toast,
    navRailBp = 860,
  } = deps;

  let treeBuilt = false;
  let treeSignature = "";
  let toggleEl = null;
  let favItemEl = null;
  let favCountEl = null;
  let favSubEl = null;
  let activeTopEl = null;
  const activeSubEls = new Set();
  const catItems = new Map();
  const viewItems = new Map();
  const subCache = new Map();
  const subOpLinks = new Map();
  const subFamilyLinks = new Map();
  const favOpLinks = new Map();

  function navRail() {
    if (typeof window !== "undefined" && window.innerWidth <= navRailBp) return false;
    return !!state.navCollapsed;
  }

  function currentSignature() {
    const cats = getCats();
    return `${getLocale()}|${cats.map((c) => c.id).join(",")}`;
  }

  function registerOpLink(opId, link) {
    let list = subOpLinks.get(opId);
    if (!list) {
      list = [];
      subOpLinks.set(opId, list);
    }
    list.push(link);
  }

  function makeQuickAddBtn(onPick) {
    const tip = tl("ui.nav.quickAddNode", "添加到画布 / 配方链", "Add to canvas / recipe");
    return el("button", {
      type: "button",
      class: "nav-quick-add",
      tabindex: "-1",
      title: tip,
      "aria-label": tip,
      html: '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M8 3.25v9.5M3.25 8h9.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
      onclick: (event) => {
        event.preventDefault();
        event.stopPropagation();
        onPick(event);
      },
      ondblclick: (event) => {
        event.preventDefault();
        event.stopPropagation();
      },
    });
  }

  function buildFavSubItems(sub) {
    favOpLinks.clear();
    const ops = loadFavorites().map(getOp).filter(operationVisible);
    if (favCountEl) favCountEl.textContent = String(ops.length);
    const nodes = [];
    if (!ops.length) {
      nodes.push(el("div", { class: "fav-empty" },
        el("div", {}, t("ui.fav.emptyNone")),
        el("div", { class: "fav-empty-hint" }, t("ui.fav.emptyHint"))));
    } else {
      for (const op of ops) {
        const link = el("a", {
          class: "nav-subitem",
          href: "#/op/" + op.id,
          draggable: op.referenceOnly ? "false" : "true",
          onclick: (event) => recipeAwareClick(event, () => selectOp(op.id)),
          ondblclick: (event) => recipeOpDoubleClick(event, op.id),
          ondragstart: (event) => {
            if (op.referenceOnly) { event.preventDefault(); return; }
            if (!event.dataTransfer) return;
            event.dataTransfer.effectAllowed = "copy";
            try { event.dataTransfer.setData("application/x-ebctf-op", op.id); } catch {}
            try { event.dataTransfer.setData("text/plain", opName(op)); } catch {}
          },
          oncontextmenu: (event) => {
            if (event.altKey) showFavoriteMenu(event, { opId: op.id });
          },
        },
          msym("star"),
          el("span", { class: "nav-subitem-label" }, opName(op)),
          !op.referenceOnly ? makeQuickAddBtn(() => quickAddOp?.(op.id)) : null,
        );
        favOpLinks.set(op.id, link);
        nodes.push(link);
        if (!op.referenceOnly) attachTouchDragToRecipe(link, () => op.id);
      }
    }
    sub.replaceChildren(...nodes);
  }

  function ensureFavSub() {
    if (!favSubEl) {
      favSubEl = el("div", { class: "nav-sub" });
      buildFavSubItems(favSubEl);
    }
    return favSubEl;
  }

  function toggleFavCat() {
    const ops = loadFavorites().map(getOp).filter(operationVisible);
    if (navRail()) {
      if (ops.length) selectOp(ops[0].id);
      return;
    }
    const collapsing = state.expandedCats.includes("fav");
    if (collapsing) state.expandedCats = state.expandedCats.filter((id) => id !== "fav");
    else state.expandedCats.push("fav");
    if (!favItemEl) return;
    const sub = ensureFavSub();
    if (!sub.isConnected) {
      sub.hidden = true;
      favItemEl.after(sub);
    }
    favItemEl.classList.toggle("expanded", !collapsing);
    favItemEl.setAttribute("aria-expanded", String(!collapsing));
    if (collapsing && sub.contains(document.activeElement)) favItemEl.focus({ preventScroll: true });
    setNavigationExpanded(sub, !collapsing);
  }

  function buildFavItem() {
    const ops = loadFavorites().map(getOp).filter(operationVisible);
    const expanded = state.expandedCats.includes("fav") && !navRail();
    favCountEl = el("span", { class: "nav-count" }, String(ops.length));
    favItemEl = el("div", {
      class: "nav-item nav-fav" + (expanded ? " expanded" : ""),
      title: navRail() ? t("ui.fav.cat") : "",
      "aria-expanded": String(expanded),
      ...keyBtn(toggleFavCat),
      onclick: toggleFavCat,
      oncontextmenu: (event) => {
        event.preventDefault();
        event.stopPropagation();
        openFavMenu(event.clientX, event.clientY, { onChange: onFavoritesChanged });
      },
    }, msym("star"), el("span", { class: "nav-label" }, t("ui.fav.cat")), favCountEl);
    return favItemEl;
  }

  function buildCategorySub(cat) {
    const cached = subCache.get(cat.id);
    if (cached) return cached;

    const sub = el("div", { class: "nav-sub" });
    if (cat.id === "crypto") {
      const auditLink = el("a", {
        class: "nav-subitem",
        href: "#/audit",
        onclick: (e) => navLinkClick(e, () => goAudit()),
      }, el("span", { class: "nav-subitem-label" }, tl("ui.nav.audit", "弱点诊断", "Crypto Audit")));
      viewItems.set("audit", auditLink);
      sub.append(auditLink);
    } else if (cat.id === "analysis") {
      const gmEvalLink = el("a", {
        class: "nav-subitem",
        href: "#/gmeval",
        onclick: (e) => navLinkClick(e, () => goGmEval()),
      }, el("span", { class: "nav-subitem-label" }, tl("ui.nav.gmeval", "密评量化评估", "GM/T 0115 Eval")));
      viewItems.set("gmeval", gmEvalLink);
      sub.append(gmEvalLink);
    }

    const famMap = new Map(familyGroup(cat.id).map((g) => [g.family, g]));
    const famDone = new Set();
    const catOps = [...opsByCat(cat.id, { includeReferences: true })];
    if (cat.id === "stegoFile") {
      const stegIdx = catOps.findIndex((o) => o.id === "stegSolve");
      if (stegIdx > 0) catOps.unshift(catOps.splice(stegIdx, 1)[0]);
    } else if (cat.id === "crypto") {
      const rsaWbIdx = catOps.findIndex((o) => o.id === "rsaCtfWorkbench");
      if (rsaWbIdx > 0) catOps.unshift(catOps.splice(rsaWbIdx, 1)[0]);
    }

    for (const op of catOps) {
      if (op.family && famMap.has(op.family)) {
        if (famDone.has(op.family)) continue;
        famDone.add(op.family);
        const grp = famMap.get(op.family);
        const first = grp.ops[0];
        let bestRank = 0;
        let bestNote = "";
        for (const m of grp.ops) {
          const md = isHotOp(m.id) ? getHotMeta(m.id) : null;
          if (!md) continue;
          const r = md.rank || 2;
          if (!bestRank || r < bestRank) {
            bestRank = r;
            bestNote = md.note || "";
          }
        }
        const fa = el("a", {
          class: "nav-subitem nav-family"
            + (bestRank ? " ctf-hot" : "")
            + (bestRank === 1 ? " ctf-hot-top" : ""),
          href: "#/op/" + first.id,
          draggable: "true",
          title: bestNote || null,
          oncontextmenu: (e) => {
            if (e.altKey) showFavoriteMenu(e, { entries: grp.ops.map((m) => ({ opId: m.id, label: opName(m) })) });
          },
          onclick: (e) => recipeAwareClick(e, () => selectOp(first.id)),
          ondblclick: (e) => recipeFamilyDoubleClick(e, grp.family),
          ondragstart: (e) => {
            if (!e.dataTransfer) return;
            e.dataTransfer.effectAllowed = "copy";
            try { e.dataTransfer.setData("application/x-ebctf-family", grp.family); } catch {}
            try { e.dataTransfer.setData("application/x-ebctf-op", first.id); } catch {}
            try { e.dataTransfer.setData("text/plain", familyName(grp.family, grp.name)); } catch {}
          },
        },
          el("span", { class: "nav-subitem-label" }, familyName(grp.family, grp.name)),
          el("span", { class: "fam-count" }, "×" + grp.ops.length),
          makeQuickAddBtn((e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            quickAddFamily?.(grp.family, rect.right, rect.top);
          }),
        );
        subFamilyLinks.set(grp.family, fa);
        sub.append(fa);
        attachTouchDragToRecipe(fa, () => first.id, () => grp.family);
        continue;
      }

      const hot = isHotOp(op.id);
      const meta = hot ? getHotMeta(op.id) : null;
      const cls = "nav-subitem"
        + (op.requiresBridge ? " bridge" : "")
        + (hot ? " ctf-hot" : "")
        + (meta && meta.rank === 1 ? " ctf-hot-top" : "");
      const link = el("a", {
        class: cls,
        href: "#/op/" + op.id,
        draggable: op.referenceOnly ? "false" : "true",
        title: meta ? meta.note : null,
        oncontextmenu: (e) => { if (e.altKey) showFavoriteMenu(e, { opId: op.id }); },
        onclick: (e) => recipeAwareClick(e, () => selectOp(op.id)),
        ondblclick: (e) => recipeOpDoubleClick(e, op.id),
        ondragstart: (e) => {
          if (op.referenceOnly) { e.preventDefault(); return; }
          if (!e.dataTransfer) return;
          e.dataTransfer.effectAllowed = "copy";
          try { e.dataTransfer.setData("application/x-ebctf-op", op.id); } catch {}
          try { e.dataTransfer.setData("text/plain", opName(op)); } catch {}
        },
      },
        op.requiresBridge ? el("span", { class: "exe-badge" }, "EXE") : null,
        op.tags?.includes("scope:local-python") ? el("span", { class: "exe-badge python-badge", title: t("ui.op.localPython") }, "Python") : null,
        el("span", { class: "nav-subitem-label" }, opName(op)),
        !op.referenceOnly ? makeQuickAddBtn(() => quickAddOp?.(op.id)) : null,
      );
      registerOpLink(op.id, link);
      sub.append(link);
      if (!op.referenceOnly) attachTouchDragToRecipe(link, () => op.id);
    }

    subCache.set(cat.id, sub);
    return sub;
  }

  function resetMaps() {
    catItems.clear();
    viewItems.clear();
    subCache.clear();
    subOpLinks.clear();
    subFamilyLinks.clear();
    favOpLinks.clear();
    activeSubEls.clear();
    activeTopEl = null;
    favItemEl = null;
    favCountEl = null;
    favSubEl = null;
    toggleEl = null;
  }

  function buildNavTree() {
    resetMaps();
    const rail = navRail();
    const cats = getCats();
    navEl.classList.toggle("collapsed", rail);

    const frag = document.createDocumentFragment();
    toggleEl = el("div", {
      class: "nav-toggle",
      title: rail ? t("ui.nav.expand") : t("ui.nav.collapse"),
      "aria-label": rail ? t("ui.nav.expand") : t("ui.nav.collapse"),
      onclick: toggleNav,
      ...keyBtn(toggleNav),
    }, msym(rail ? "chevron_right" : "chevron_left"));
    frag.append(toggleEl);

    const homeCat = cats.find((c) => c.id === "home") || { id: "home", name: "首页 · 一把梭", icon: "bolt", pinned: true };
    const homeLink = el("a", {
      class: "nav-item pinned",
      href: "#/home",
      title: rail ? catName(homeCat) : "",
      "data-nav-cat": "home",
      onclick: (e) => navLinkClick(e, () => goHome()),
    }, msym(homeCat.icon), el("span", { class: "nav-label" }, catName(homeCat)));
    catItems.set("home", homeLink);
    viewItems.set("home", homeLink);
    frag.append(homeLink);

    const pinnedEntries = [
      { view: "recipe", cls: "nav-recipe", href: "#/recipe", icon: "account_tree", label: () => t("ui.nav.recipe"), go: goRecipe },
      { view: "gm", cls: "nav-gm", href: "#/gm", icon: "verified_user", label: () => tl("ui.nav.gm", "国密合规", "GM Compliance"), go: goGm },
      { view: "inspect", cls: "nav-inspect", href: "#/inspect", icon: "visibility", label: () => t("ui.nav.inspect"), go: goInspect },
      { view: "codeimg", cls: "nav-codeimg", href: "#/codeimg", icon: "menu_book", label: () => t("ui.nav.codeimg"), go: goCodeImg },
      { view: "quickconv", cls: "nav-quickconv", href: "#/quickconv", icon: "calculate", label: () => t("ui.nav.quickconv"), go: goQuickConv },
    ];
    for (const entry of pinnedEntries) {
      if (!routeVisible(entry.view)) continue;
      const labelText = entry.label();
      const link = el("a", {
        class: "nav-item " + entry.cls,
        href: entry.href,
        title: rail ? labelText : "",
        "data-nav-view": entry.view,
        onclick: (e) => navLinkClick(e, () => entry.go()),
      }, msym(entry.icon), el("span", { class: "nav-label" }, labelText));
      viewItems.set(entry.view, link);
      frag.append(link);
    }
    frag.append(el("div", { class: "nav-sep" }));

    let pluginGroupStarted = false;
    for (const cat of cats) {
      if (cat.id === "home") continue;
      if (cat.plugin && !pluginGroupStarted) {
        pluginGroupStarted = true;
        frag.append(el("div", { class: "nav-plugin-sep" }));
        frag.append(el("div", { class: "nav-plugin-title" }, t("ui.nav.extSection")));
      }
      if (cat.id === "base") {
        frag.append(buildFavItem());
        if (state.expandedCats.includes("fav") && !rail) frag.append(ensureFavSub());
      }
      const count = opsByCat(cat.id, { includeReferences: true }).filter((op) => isCountedOp(op) || op.referenceOnly).length;
      const expanded = state.expandedCats.includes(cat.id) && !rail;
      const item = el("div", {
        class: "nav-item" + (cat.pinned ? " pinned" : "") + (expanded ? " expanded" : "") + (cat.id.startsWith("bridge") ? " bridge" : ""),
        title: rail ? catName(cat) : "",
        "data-nav-cat": cat.id,
        "aria-expanded": String(expanded),
        onclick: (e) => onNavClick(cat, e.currentTarget),
        ...keyBtn(() => onNavClick(cat)),
      },
        msym(cat.icon),
        el("span", { class: "nav-label" }, catName(cat)),
        count ? el("span", { class: "nav-count" }, String(count)) : null,
        msym("chevron_right", "nav-caret"),
      );
      catItems.set(cat.id, item);
      frag.append(item);
      if (expanded) frag.append(buildCategorySub(cat));
      if (cat.pinned) frag.append(el("div", { class: "nav-sep" }));
    }

    navEl.replaceChildren(frag);
    treeBuilt = true;
    treeSignature = currentSignature();
  }

  function syncExpandedStates(animate = true) {
    const rail = navRail();
    if (favItemEl) {
      const shouldFav = !rail && state.expandedCats.includes("fav");
      const wasFav = favItemEl.classList.contains("expanded");
      if (shouldFav !== wasFav) {
        favItemEl.classList.toggle("expanded", shouldFav);
        favItemEl.setAttribute("aria-expanded", String(shouldFav));
        if (shouldFav) {
          const sub = ensureFavSub();
          if (!sub.isConnected) {
            sub.hidden = true;
            favItemEl.after(sub);
          }
          setNavigationExpanded(sub, true, { immediate: !animate });
        } else if (favSubEl && favSubEl.isConnected) {
          if (favSubEl.contains(document.activeElement)) favItemEl.focus({ preventScroll: true });
          setNavigationExpanded(favSubEl, false, { immediate: !animate });
        }
      }
    }

    for (const [catId, item] of catItems) {
      if (catId === "home") continue;
      const shouldExpand = !rail && state.expandedCats.includes(catId);
      const isExpanded = item.classList.contains("expanded");
      const cachedSub = subCache.get(catId);
      if (shouldExpand !== isExpanded || (shouldExpand && (!cachedSub || !cachedSub.isConnected || cachedSub.hidden || cachedSub.inert))) {
        item.classList.toggle("expanded", shouldExpand);
        item.setAttribute("aria-expanded", String(shouldExpand));
        if (shouldExpand) {
          const cat = getCats().find((c) => c.id === catId);
          if (!cat) continue;
          const sub = buildCategorySub(cat);
          const fresh = !sub.isConnected;
          if (fresh) {
            sub.hidden = true;
            item.after(sub);
          }
          if (fresh || sub.hidden || sub.inert) {
            setNavigationExpanded(sub, true, { immediate: !animate });
          }
        } else if (cachedSub && cachedSub.isConnected && (!cachedSub.hidden || !cachedSub.inert)) {
          if (cachedSub.contains(document.activeElement)) item.focus({ preventScroll: true });
          setNavigationExpanded(cachedSub, false, { immediate: !animate });
        }
      }
    }
  }

  function syncActiveOnly(op = null) {
    const activeOp = op || (state.view === "op" && state.opId ? getOp(state.opId) : null);
    let nextTop = null;
    if (state.view === "op" && activeOp) nextTop = catItems.get(activeOp.cat) || null;
    else if (state.view === "audit") nextTop = catItems.get("crypto") || null;
    else if (state.view === "gmeval") nextTop = catItems.get("analysis") || null;
    else if (state.view === "nodes") nextTop = viewItems.get("recipe") || null;
    else nextTop = viewItems.get(state.view) || null;

    if (activeTopEl !== nextTop) {
      if (activeTopEl) {
        activeTopEl.classList.remove("on");
        if (activeTopEl.tagName === "A") activeTopEl.removeAttribute("aria-current");
      }
      if (nextTop) {
        nextTop.classList.add("on");
        if (nextTop.tagName === "A") nextTop.setAttribute("aria-current", "page");
      }
      activeTopEl = nextTop;
    }

    const nextSubs = new Set();
    if (state.view === "op" && activeOp) {
      const links = subOpLinks.get(activeOp.id);
      if (links) for (const link of links) nextSubs.add(link);
      if (activeOp.family) {
        const famLink = subFamilyLinks.get(activeOp.family);
        if (famLink) nextSubs.add(famLink);
      }
      const favLink = favOpLinks.get(activeOp.id);
      if (favLink) nextSubs.add(favLink);
    } else if (state.view === "audit") {
      const link = viewItems.get("audit");
      if (link) nextSubs.add(link);
    } else if (state.view === "gmeval") {
      const link = viewItems.get("gmeval");
      if (link) nextSubs.add(link);
    }

    for (const prev of activeSubEls) {
      if (!nextSubs.has(prev)) {
        prev.classList.remove("on");
        prev.removeAttribute("aria-current");
        activeSubEls.delete(prev);
      }
    }
    for (const next of nextSubs) {
      if (!activeSubEls.has(next)) {
        next.classList.add("on");
        next.setAttribute("aria-current", "page");
        activeSubEls.add(next);
      }
    }
  }

  function ensureTree() {
    if (!treeBuilt || treeSignature !== currentSignature()) {
      buildNavTree();
    }
  }

  function sync(opts = {}) {
    ensureTree();
    syncExpandedStates(opts.animate !== false);
    syncActiveOnly(opts.op || null);
  }

  function syncOp(op) {
    ensureTree();
    if (!op) {
      sync();
      return;
    }
    if (!navRail() && !state.expandedCats.includes(op.cat)) {
      state.expandedCats.push(op.cat);
    }
    syncExpandedStates(true);
    syncActiveOnly(op);
  }

  function onNavClick(cat, itemEl) {
    if (cat.id === "home") {
      goHome();
      return;
    }
    const ops = opsByCat(cat.id, { includeReferences: true });
    if (!ops.length) {
      toast(t("ui.op.emptyCat", catName(cat)));
      return;
    }
    if (navRail()) {
      selectOp(ops[0].id);
      return;
    }
    const collapsing = state.expandedCats.includes(cat.id);
    if (collapsing) state.expandedCats = state.expandedCats.filter((c) => c !== cat.id);
    else state.expandedCats.push(cat.id);
    const item = itemEl || catItems.get(cat.id);
    if (!item) return;
    const sub = buildCategorySub(cat);
    if (!sub.isConnected) {
      sub.hidden = true;
      item.after(sub);
    }
    item.classList.toggle("expanded", !collapsing);
    item.setAttribute("aria-expanded", String(!collapsing));
    if (collapsing && sub.contains(document.activeElement)) item.focus({ preventScroll: true });
    setNavigationExpanded(sub, !collapsing);
  }

  function toggleNav() {
    resizeNavigation(navEl, wsEl, () => {
      state.navCollapsed = !state.navCollapsed;
      if (state.navCollapsed) state.expandedCats = [];
      try { localStorage.setItem("ebctf_nav_collapsed", state.navCollapsed ? "1" : "0"); } catch {}
      syncLayout();
    });
  }

  function syncLayout() {
    ensureTree();
    const rail = navRail();
    navEl.classList.toggle("collapsed", rail);
    if (toggleEl) {
      const label = t(rail ? "ui.nav.expand" : "ui.nav.collapse");
      toggleEl.title = label;
      toggleEl.setAttribute("aria-label", label);
      toggleEl.replaceChildren(msym(rail ? "chevron_right" : "chevron_left"));
    }
    for (const item of navEl.querySelectorAll(".nav-item")) {
      item.title = rail ? (item.querySelector(".nav-label")?.textContent || "") : "";
    }
    syncExpandedStates(false);
    syncActiveOnly();
  }

  function refreshFavorites() {
    ensureTree();
    const ops = loadFavorites().map(getOp).filter(Boolean);
    if (favCountEl) favCountEl.textContent = String(ops.length);
    if (favSubEl) {
      for (const link of [...activeSubEls]) {
        if (favSubEl.contains(link)) activeSubEls.delete(link);
      }
      buildFavSubItems(favSubEl);
    }
    syncActiveOnly();
  }

  function ensureCategorySub(catId) {
    ensureTree();
    const cat = getCats().find((c) => c.id === catId);
    return cat ? buildCategorySub(cat) : null;
  }

  function rebuild() {
    buildNavTree();
    sync({ animate: false });
  }

  return {
    navRail,
    sync,
    syncOp,
    syncLayout,
    refreshFavorites,
    ensureCategorySub,
    rebuild,
    toggleNav,
  };
}
