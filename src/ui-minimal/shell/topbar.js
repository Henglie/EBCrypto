/*
 * src/ui-minimal/shell/topbar.js — 1:1 parity Topbar (Brand | Ctrl+K Unified Search | Right Actions).
 * Zero route clutter in topbar; zero recentOps history.
 */
import {
  engine,
  el,
  L,
  tKey,
  getFavorites,
  appState,
  navigate,
  operationVisible,
} from "../lib/ctx.js";
import { openEnvDialog } from "./dialogs.js";

const PAGE_SIZE = 30;
let _searchResults = [];
let _shownCount = PAGE_SIZE;
let _activeIndex = -1;

export function syncFullUiLink() {
  const link = document.getElementById("switchToTelegram");
  if (!link) return;
  const hash = location.hash && location.hash.startsWith("#/") ? location.hash : "#/home";
  link.setAttribute("href", "index.html" + hash);
  link.textContent = tKey("ui.env.fullUi", "完整界面", "Full UI");
}

export function syncTopbarText() {
  const brandEl = document.getElementById("minBrand");
  const verEl = document.getElementById("minAppVer");
  const searchEl = document.getElementById("minSearch");
  const btnAll = document.getElementById("minBtnAllOps");
  const btnAbout = document.getElementById("minBtnAbout");
  const btnEnv = document.getElementById("minBtnEnv");
  const btnPlugins = document.getElementById("minBtnPlugins");
  const btnUpdateLabel = document.getElementById("minBtnUpdateLabel");

  const brandName = engine.env.displayAppName(engine.i18n.getLocale(), appState.initInfo?.license);

  if (brandEl) brandEl.textContent = brandName;
  if (verEl) verEl.textContent = "v" + engine.version;
  document.title = `${brandName} · EBCrypto — ${L("极简原生模式", "Minimal Native Mode")}`;

  if (searchEl) {
    searchEl.placeholder = L(
      "搜索编解码 / 加解密（中文 / 拼音 / 英文 / 别名 / #标签）",
      "Search codecs / ciphers (name / alias / #tag)...",
    );
  }
  if (btnAll) {
    btnAll.textContent = tKey("ui.nav.allOps", "全部算法", "All Ops");
    btnAll.setAttribute("aria-current", appState.route.view === "all" ? "page" : "");
    if (appState.route.view !== "all") btnAll.removeAttribute("aria-current");
  }
  if (btnAbout) {
    btnAbout.textContent = tKey("ui.nav.about", "关于", "About");
    if (appState.route.view === "about") btnAbout.setAttribute("aria-current", "page");
    else btnAbout.removeAttribute("aria-current");
  }
  if (btnEnv) btnEnv.textContent = tKey("ui.nav.env", "环境", "Environment");
  if (btnPlugins) {
    btnPlugins.textContent = tKey("ui.nav.plugins", "扩展", "Extensions");
    if (appState.route.view === "plugins") btnPlugins.setAttribute("aria-current", "page");
    else btnPlugins.removeAttribute("aria-current");
  }
  if (btnUpdateLabel) btnUpdateLabel.textContent = tKey("ui.topbar.update", "检查更新", "Updates");
  syncFullUiLink();
}

function populateLangSelect() {
  const sel = document.getElementById("minLang");
  if (!sel) return;
  const cur = engine.i18n.getLocale();
  const locs = engine.i18n.locales();
  const meta = engine.i18n.LOCALE_META || {};
  sel.replaceChildren(
    ...locs.map((code) => {
      const m = meta[code] || {};
      const label = (m.native || m.name || code) + (m.dir === "rtl" ? " [RTL]" : "");
      return el("option", { value: code, selected: code === cur }, label);
    }),
  );
  sel.value = cur;
}

export function initTopbar() {
  const searchEl = document.getElementById("minSearch");
  const dlg = document.getElementById("minSearchResults");
  const langSel = document.getElementById("minLang");
  const btnEnv = document.getElementById("minBtnEnv");

  if (btnEnv) {
    btnEnv.addEventListener("click", () => openEnvDialog());
  }

  populateLangSelect();
  if (langSel) {
    langSel.addEventListener("change", async () => {
      const code = langSel.value;
      await engine.i18n.setLocale(code);
      document.documentElement.lang = code;
      document.documentElement.dir = engine.i18n.getDir();
      if (!engine.i18n.isCnBaseLocale(code)) {
        engine.edu.ensureEn();
      }
      syncTopbarText();
      appState.navRefresh();
      appState.routeRefresh();
      if (typeof engine.warmupSearchIndex === "function") engine.warmupSearchIndex();
    });
  }

  function closeSearch() {
    if (dlg && dlg.open) dlg.close();
    if (searchEl) searchEl.setAttribute("aria-expanded", "false");
    _activeIndex = -1;
  }

  function openOpOrAdd(opId) {
    closeSearch();
    if (searchEl) searchEl.value = "";
    navigate("#/op/" + encodeURIComponent(opId));
  }

  function renderSearchPopup() {
    if (!dlg || !searchEl) return;
    const q = searchEl.value.trim();
    const favs = new Set(getFavorites());
    const nodes = [];

    if (!q) {
      // Show Favorites & CTF Hot (NEVER recentOps!)
      const favIds = [...favs].filter((id) => operationVisible(engine.getOp(id)));
      const hotArr = engine.smart.CTF_HOT ? [...engine.smart.CTF_HOT] : [];
      const hotIds = hotArr.filter((id) => operationVisible(engine.getOp(id)) && !favs.has(id)).slice(0, 15);
      _searchResults = [
        ...favIds.map((id) => ({ id, group: "fav" })),
        ...hotIds.map((id) => ({ id, group: "hot" })),
      ];
      if (favIds.length) {
        nodes.push(el("div", { class: "min-search-group-label" }, L(`收藏（${favIds.length}）`, `Favorites (${favIds.length})`)));
        favIds.forEach((id, i) => {
          const op = engine.getOp(id);
          nodes.push(makeResultBtn(op, i, true));
        });
      }
      if (hotIds.length) {
        nodes.push(el("div", { class: "min-search-group-label" }, L("高频常用算法", "Frequently Used")));
        hotIds.forEach((id, j) => {
          const op = engine.getOp(id);
          nodes.push(makeResultBtn(op, favIds.length + j, false));
        });
      }
    } else {
      const all = engine.searchOps(q, { limit: 0 }).filter(h => operationVisible(h.op));
      _searchResults = all;
      const slice = all.slice(0, _shownCount);
      if (!slice.length) {
        nodes.push(el("p", null, L("未找到匹配算法，试试中文、拼音首字母、英文缩写或 #标签。", "No matching operations. Try name, alias, or #tag.")));
      } else {
        nodes.push(el("div", { class: "min-search-group-label" }, L(`匹配 ${all.length} 项（显示 ${slice.length} 项）`, `${all.length} matches (showing ${slice.length})`)));
        slice.forEach((hit, idx) => {
          nodes.push(makeResultBtn(hit.op, idx, favs.has(hit.id), hit.displayLabel));
        });
        if (all.length > slice.length) {
          nodes.push(
            el("div", { class: "min-row" },
              el("button", {
                type: "button",
                onclick: (e) => {
                  e.stopPropagation();
                  _shownCount += PAGE_SIZE;
                  renderSearchPopup();
                },
              }, L(`加载更多（余 ${all.length - slice.length} 项）`, `Load more (${all.length - slice.length} left)`)),
            ),
          );
        }
      }
    }

    dlg.replaceChildren(...nodes);
    if (!dlg.open) dlg.show();
    searchEl.setAttribute("aria-expanded", "true");
    syncSelection();
  }

  function makeResultBtn(op, idx, isFav, displayLabel = null) {
    const label = displayLabel || engine.opName(op);
    const cat = engine.CATEGORIES.find((c) => c.id === op.cat);
    const href = "#/op/" + encodeURIComponent(op.id);
    const row = el("div", { class: "min-row", style: { margin: "0", gap: "0.25rem" } });
    const link = el("a", {
      href,
      class: "min-search-item",
      role: "option",
      draggable: "true",
      "data-idx": String(idx),
      "data-op-id": op.id,
      "aria-selected": String(idx === _activeIndex),
      ondragstart: (e) => {
        try { e.dataTransfer?.setData("text/ebctf-op", op.id); e.dataTransfer?.setData("text/plain", op.id); } catch { /* ignore */ }
      },
      onclick: (e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) {
          closeSearch();
          return;
        }
        e.preventDefault();
        openOpOrAdd(op.id);
      },
    },
      el("span", null, (isFav ? "★ " : "") + label),
      el("span", { class: "min-search-meta" }, `${op.id} · ${cat ? engine.catName(cat) : op.cat}`),
    );
    link.style.flex = "1 1 auto";
    row.append(link);
    if (typeof appState.recipeQuickAdd === "function" && !op.referenceOnly) {
      row.append(
        el("button", {
          type: "button",
          title: L("加入配方 / 节点图", "Add to recipe / graph"),
          onclick: (e) => {
            e.stopPropagation();
            appState.recipeQuickAdd(op.id);
            closeSearch();
          },
        }, "+"),
      );
    }
    return row;
  }

  function syncSelection() {
    if (!dlg) return;
    const opts = dlg.querySelectorAll(".min-search-item");
    opts.forEach((o, i) => {
      const sel = i === _activeIndex;
      o.setAttribute("aria-selected", String(sel));
      if (sel) o.scrollIntoView({ block: "nearest" });
    });
  }

  if (searchEl) {
    const nudgeWarmup = () => {
      if (typeof engine.warmupSearchIndex === "function") engine.warmupSearchIndex();
    };
    searchEl.addEventListener("pointerenter", nudgeWarmup, { passive: true });
    searchEl.addEventListener("focus", () => {
      nudgeWarmup();
      _shownCount = PAGE_SIZE;
      _activeIndex = -1;
      renderSearchPopup();
    });
    searchEl.addEventListener("input", () => {
      _shownCount = PAGE_SIZE;
      _activeIndex = 0;
      renderSearchPopup();
    });
    searchEl.addEventListener("keydown", (e) => {
      if (!dlg || !dlg.open) return;
      const opts = dlg.querySelectorAll(".min-search-item");
      if (e.key === "Escape") {
        e.preventDefault();
        closeSearch();
        searchEl.blur();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        _activeIndex = opts.length ? (_activeIndex + 1) % opts.length : -1;
        syncSelection();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        _activeIndex = opts.length ? (_activeIndex - 1 + opts.length) % opts.length : -1;
        syncSelection();
      } else if (e.key === "Enter") {
        e.preventDefault();
        const pick = opts[_activeIndex >= 0 ? _activeIndex : 0];
        if (pick) {
          const opId = pick.getAttribute("data-op-id");
          if (opId) openOpOrAdd(opId);
          else pick.click();
        }
      }
    });
  }

  document.addEventListener("click", (e) => {
    const wrap = document.getElementById("minSearchWrap");
    if (dlg && dlg.open && wrap && !wrap.contains(e.target)) {
      closeSearch();
    }
  });

  appState.topbarRefresh = () => {
    populateLangSelect();
    syncTopbarText();
  };
  syncTopbarText();
}
