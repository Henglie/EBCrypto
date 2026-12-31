/*
 * src/ui-minimal/shell.js — 1:1 parity Topbar + Persistent Non-Rebuilding Collapsible SideNav + Env Dialog.
 * Fixes MT886 root causes:
 *   - Sidebar collapse toggles CSS attribute only (zero DOM rebuild, preserves scrollTop & focus, zero workspace deformation)
 *   - Topbar matches index.html 1:1 (UI shell switcher lives inside Env dialog, never crammed in topbar)
 *   - Zero recentOps history persistence
 */
import {
  engine,
  controllers,
  platform,
  h,
  L,
  tKey,
  opTitle,
  catTitle,
  appState,
  navigate,
  openModal,
  closeModal,
  switchUiShell,
  STORAGE_KEYS,
  categoryVisible,
  operationVisible,
  routeVisible,
  ctfFeaturesHidden,
  setCtfFeaturesHidden,
  nodeViewEnabled,
  setNodeViewEnabled,
} from './dom.js';

const PINNED_ROUTES = [
  ['home', '#/home', 'ui.nav.home', '首页 · 一把梭', 'Home · Smart Decode'],
  ['recipe', '#/recipe', 'ui.nav.recipe', '配方链', 'Recipe'],
  ['gm', '#/gm', 'ui.nav.gm', '国密合规', 'GM Compliance'],
  ['inspect', '#/inspect', 'ui.nav.inspect', '字符显示器', 'Inspector'],
  ['codeimg', '#/codeimg', 'ui.nav.codeimg', '图形编码查询', 'Graphic Codes'],
  ['quickconv', '#/quickconv', 'ui.nav.quickconv', '快速换算', 'Quick Convert'],
];

const UI_SHELL_CHOICES = [
  { id: 'official-tg-m3', entry: 'index.html', zh: '官方默认 · Telegram 风格 M3UI（高保密推荐）', en: 'Official Telegram M3UI (High-Security)' },
  { id: 'official-minimal', entry: 'minimal.html', zh: '官方极简原生 UI（当前 · 高保密推荐）', en: 'Official Minimal Native UI (Active)' },
  { id: 'gpui-geek-dark', entry: 'index.html', zh: 'GPUI 极客暗黑（官方示例 L1）', en: 'GPUI Geek Dark (Example L1)' },
  { id: 'go-command-shell', entry: 'ui-shell.html', zh: 'Go 命令面板极简风（官方示例 L2）', en: 'Go Command Shell (Example L2)' },
];

export function syncTopbarText() {
  const brandEl = document.getElementById('minBrand');
  const verEl = document.getElementById('minAppVer');
  const searchEl = document.getElementById('minSearch');
  const btnAll = document.getElementById('minBtnAllOps');
  const btnAbout = document.getElementById('minBtnAbout');
  const btnEnv = document.getElementById('minBtnEnv');
  const btnPlugins = document.getElementById('minBtnPlugins');
  const btnUpdateLabel = document.getElementById('minBtnUpdateLabel');
  const brand = engine.env.displayAppName(engine.i18n.getLocale(), appState.initInfo?.license);
  if (brandEl) brandEl.textContent = brand;
  if (verEl) verEl.textContent = 'v' + engine.version;
  document.title = `${brand} · EBCrypto — ${L('极简原生模式', 'Minimal Native Mode')}`;
  if (searchEl) searchEl.placeholder = L('搜索编解码 / 加解密（中文 / 拼音 / 英文 / 别名 / #标签）', 'Search codecs / ciphers...');
  const mark = (node, active, label) => {
    if (!node) return;
    node.textContent = label;
    if (active) node.setAttribute('aria-current', 'page');
    else node.removeAttribute('aria-current');
  };
  mark(btnAll, appState.route.view === 'all', tKey('ui.nav.allOps', '全部算法', 'All Ops'));
  mark(btnAbout, appState.route.view === 'about', tKey('ui.nav.about', '关于', 'About'));
  mark(btnPlugins, appState.route.view === 'plugins', tKey('ui.nav.plugins', '扩展', 'Extensions'));
  if (btnEnv) btnEnv.textContent = tKey('ui.nav.env', '环境', 'Environment');
  if (btnUpdateLabel) btnUpdateLabel.textContent = tKey('ui.topbar.update', '检查更新', 'Updates');
}

export function openEnvDialog() {
  const rmCheck = h('input', {
    type: 'checkbox',
    id: 'minEnvReduceMotion',
    checked: document.documentElement.classList.contains('reduce-motion'),
    onchange: (e) => {
      const on = Boolean(e.target.checked);
      document.documentElement.classList.toggle('reduce-motion', on);
      try { localStorage.setItem(STORAGE_KEYS.reduceMotion, on ? '1' : '0'); } catch { /* ignore */ }
    },
  });
  const ctfCheck = h('input', {
    type: 'checkbox',
    checked: ctfFeaturesHidden(),
    onchange: (e) => setCtfFeaturesHidden(Boolean(e.target.checked)),
  });
  const nodeCheck = h('input', {
    type: 'checkbox',
    checked: nodeViewEnabled(),
    onchange: (e) => setNodeViewEnabled(Boolean(e.target.checked)),
  });

  const shellBtns = UI_SHELL_CHOICES.map((s) => h('button', {
    type: 'button',
    'data-ui-plugin-id': s.id,
    'aria-pressed': String(s.id === 'official-minimal'),
    onclick: () => switchUiShell(s.id, s.entry),
  }, L(s.zh, s.en)));

  const resetBtn = h('button', {
    type: 'button',
    onclick: async () => {
      await controllers.drafts.clearAllDrafts?.();
      try { localStorage.removeItem(STORAGE_KEYS.navCollapsed); localStorage.removeItem(STORAGE_KEYS.navWidth); } catch { /* ignore */ }
      closeModal();
      location.reload();
    },
  }, L('清空本地草稿与界面偏好', 'Clear Local Drafts & Preferences'));

  openModal(L('环境与 UI 皮肤插件', 'Environment & UI Plugins'), [
    h('div', { class: 'min-card' },
      h('strong', null, L('运行边界（零外发）', 'Offline Zero-Outbound Runtime')),
      h('div', null, L(`版本：v${engine.version} · 已注册算子：${engine.OPS.length}`, `Version: v${engine.version} · Operations: ${engine.OPS.length}`)),
      h('label', { class: 'min-row' }, rmCheck, L('减少动效（html.reduce-motion）', 'Reduce Motion')),
      h('label', { class: 'min-row' }, ctfCheck, L('屏蔽 CTF 相关功能', 'Hide CTF-specific Features')),
      h('label', { class: 'min-row' }, nodeCheck, L('启用配方节点图视图', 'Enable Node Graph View')),
    ),
    h('div', { class: 'min-card', 'data-ui-slot': 'ui-plugin-switcher' },
      h('strong', null, L('UI 皮肤插件切换（持久化重载）', 'UI Skin Plugin Switcher')),
      ...shellBtns,
    ),
    h('div', { class: 'min-row' }, resetBtn),
  ]);
}

export function initTopbar() {
  const searchEl = document.getElementById('minSearch');
  const dlg = document.getElementById('minSearchResults');
  const langSel = document.getElementById('minLang');
  const btnEnv = document.getElementById('minBtnEnv');

  if (btnEnv) btnEnv.onclick = () => openEnvDialog();

  if (langSel) {
    const cur = engine.i18n.getLocale();
    const meta = engine.i18n.LOCALE_META || {};
    langSel.replaceChildren(...engine.i18n.locales().map((code) => {
      const m = meta[code] || {};
      return h('option', { value: code, selected: code === cur }, (m.native || m.name || code) + (m.dir === 'rtl' ? ' [RTL]' : ''));
    }));
    langSel.value = cur;
    langSel.onchange = async () => {
      const code = langSel.value;
      await engine.i18n.setLocale(code);
      document.documentElement.lang = code;
      document.documentElement.dir = engine.i18n.getDir();
      if (!engine.i18n.isCnBaseLocale(code)) engine.edu.ensureEn?.();
      syncTopbarText();
      rebuildSideNav(true);
      appState.routeRefresh();
    };
  }

  const closeSearch = () => {
    if (dlg?.open) dlg.close();
    searchEl?.setAttribute('aria-expanded', 'false');
  };

  const renderSearch = () => {
    if (!dlg || !searchEl) return;
    const q = searchEl.value.trim();
    const favIds = (controllers.navigation.getState().favorites || []).filter((id) => operationVisible(engine.getOp(id)));
    const hits = q
      ? controllers.navigation.search(q, { limit: 30 }).filter((x) => operationVisible(engine.getOp(x.id)))
      : [
          ...favIds.map((id) => engine.getOp(id)).filter(Boolean),
          ...[...(engine.smart.CTF_HOT || [])].filter((id) => !favIds.includes(id)).slice(0, 14).map((id) => engine.getOp(id)).filter(Boolean),
        ];

    dlg.replaceChildren(
      h('div', { class: 'min-search-group-label' }, q ? L(`搜索结果（${hits.length}）`, `Results (${hits.length})`) : L('收藏与常用算法', 'Favorites & Common')),
      ...(hits.length
        ? hits.map((op) => h('button', {
            type: 'button',
            class: 'min-search-hit',
            role: 'option',
            onclick: () => { closeSearch(); searchEl.value = ''; navigate(`#/op/${encodeURIComponent(op.id)}`); },
          }, h('span', null, opTitle(op)), h('small', { class: 'min-mono' }, op.id)))
        : [h('div', { class: 'min-search-group-label' }, L('无匹配算法', 'No matching operations'))]),
    );
    if (!dlg.open) dlg.show();
    searchEl.setAttribute('aria-expanded', 'true');
  };

  if (searchEl) {
    searchEl.addEventListener('input', renderSearch);
    searchEl.addEventListener('focus', renderSearch);
    searchEl.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { closeSearch(); searchEl.blur(); }
      else if (e.key === 'Enter') {
        const first = dlg?.querySelector('.min-search-hit');
        if (first) { e.preventDefault(); first.click(); }
      }
    });
    document.addEventListener('click', (e) => {
      if (!dlg?.open) return;
      if (!dlg.contains(e.target) && e.target !== searchEl) closeSearch();
    });
  }
}

/* ---- Persistent SideNav (Zero DOM rebuild on collapse/expand; scroll & focus preserved) ---- */
let _navBuilt = false;
let _navLinks = new Map();
let _favUl = null;
let _favSummaryCount = null;
const _openCats = new Set();

let _savedNavScroll = 0;

function applyCollapsed(collapsed) {
  const layout = document.getElementById('minLayout');
  const navBody = document.querySelector('#minSidenav .min-nav-body');
  if (!layout) return;
  if (collapsed && navBody) {
    _savedNavScroll = navBody.scrollTop;
  }
  layout.setAttribute('data-nav-collapsed', collapsed ? '1' : '0');
  if (!collapsed && navBody && _savedNavScroll > 0) {
    void navBody.offsetHeight;
    navBody.scrollTop = _savedNavScroll;
  }
  const toggle = document.getElementById('minNavToggle');
  if (toggle) {
    toggle.setAttribute('aria-expanded', String(!collapsed));
    toggle.title = collapsed ? L('展开侧栏', 'Expand sidebar') : L('收起侧栏', 'Collapse sidebar');
    toggle.textContent = collapsed ? '→' : '←';
  }
  try { localStorage.setItem(STORAGE_KEYS.navCollapsed, collapsed ? '1' : '0'); } catch { /* ignore */ }
}

export function initSideNav() {
  const layout = document.getElementById('minLayout');
  const resizer = document.getElementById('minNavResizer');
  if (layout) {
    try {
      const savedW = Number(localStorage.getItem(STORAGE_KEYS.navWidth));
      if (savedW >= 180 && savedW <= 440) layout.style.setProperty('--min-nav-w', `${savedW}px`);
    } catch { /* ignore */ }
  }
  if (layout && resizer) {
    let dragging = false;
    resizer.addEventListener('pointerdown', (e) => {
      if (layout.getAttribute('data-nav-collapsed') === '1') return;
      dragging = true;
      resizer.setPointerCapture?.(e.pointerId);
      e.preventDefault();
    });
    resizer.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const rtl = document.documentElement.dir === 'rtl';
      const w = Math.max(180, Math.min(440, Math.round(rtl ? window.innerWidth - e.clientX : e.clientX)));
      layout.style.setProperty('--min-nav-w', `${w}px`);
      try { localStorage.setItem(STORAGE_KEYS.navWidth, String(w)); } catch { /* ignore */ }
    });
    const stop = () => { dragging = false; };
    resizer.addEventListener('pointerup', stop);
    resizer.addEventListener('pointercancel', stop);
    resizer.addEventListener('dblclick', () => {
      layout.style.removeProperty('--min-nav-w');
      try { localStorage.removeItem(STORAGE_KEYS.navWidth); } catch { /* ignore */ }
    });
  }

  rebuildSideNav(true);
  let collapsed = false;
  try { collapsed = localStorage.getItem(STORAGE_KEYS.navCollapsed) === '1'; } catch { /* ignore */ }
  applyCollapsed(collapsed);
  appState.navRefresh = () => rebuildSideNav(false);
}

export function rebuildSideNav(force = false) {
  const nav = document.getElementById('minSidenav');
  if (!nav) return;
  if (_navBuilt && !force) {
    syncFavoritesList();
    syncActiveNavLink();
    return;
  }

  const prevScroll = nav.scrollTop;
  _navLinks.clear();
  const collapsed = document.getElementById('minLayout')?.getAttribute('data-nav-collapsed') === '1';

  const toggleBtn = h('button', {
    type: 'button',
    id: 'minNavToggle',
    class: 'min-nav-toggle',
    'aria-expanded': String(!collapsed),
    title: collapsed ? L('展开侧栏', 'Expand sidebar') : L('收起侧栏', 'Collapse sidebar'),
    onclick: () => {
      const isCol = document.getElementById('minLayout')?.getAttribute('data-nav-collapsed') === '1';
      applyCollapsed(!isCol);
      toggleBtn.focus({ preventScroll: true });
    },
  }, collapsed ? '→' : '←');

  const pinnedUl = h('ul', { class: 'min-nav-list' },
    ...PINNED_ROUTES.filter(([view]) => routeVisible(view)).map(([view, href, key, zh, en]) => {
      const a = h('a', { class: 'min-nav-link', href }, tKey(key, zh, en));
      _navLinks.set(href, a);
      return h('li', null, a);
    }),
  );

  _favUl = h('ul', null);
  _favSummaryCount = h('small', null, '0');
  const favDetails = h('details', { class: 'min-nav-cat', open: _openCats.has('fav') },
    h('summary', null, h('span', null, L('收藏夹', 'Favorites')), _favSummaryCount),
    _favUl,
  );
  favDetails.addEventListener('toggle', () => {
    if (favDetails.open) _openCats.add('fav'); else _openCats.delete('fav');
  });

  const catNodes = engine.CATEGORIES.filter((c) => categoryVisible(c)).map((cat) => {
    const ops = engine.getOpsByCat(cat.id).filter((op) => operationVisible(op));
    if (!ops.length) return null;
    const ul = h('ul', null);
    let populated = false;
    const populate = () => {
      if (populated) return;
      populated = true;
      ul.replaceChildren(...ops.map((op) => {
        const href = `#/op/${encodeURIComponent(op.id)}`;
        const a = h('a', { class: 'min-nav-link', href }, opTitle(op));
        _navLinks.set(href, a);
        return h('li', null, a);
      }));
      syncActiveNavLink();
    };
    const isOpen = _openCats.has(cat.id);
    if (isOpen) populate();
    const det = h('details', { class: 'min-nav-cat', open: isOpen },
      h('summary', null, h('span', null, catTitle(cat)), h('small', null, String(ops.length))),
      ul,
    );
    det.addEventListener('toggle', () => {
      if (det.open) { _openCats.add(cat.id); populate(); }
      else _openCats.delete(cat.id);
    });
    return det;
  }).filter(Boolean);

  nav.replaceChildren(
    h('div', { class: 'min-nav-head' }, toggleBtn),
    h('div', { class: 'min-nav-body' }, pinnedUl, favDetails, ...catNodes),
  );
  _navBuilt = true;
  syncFavoritesList();
  syncActiveNavLink();
  nav.scrollTop = prevScroll;
}

export function syncFavoritesList() {
  if (!_favUl) return;
  const favs = (controllers.navigation.getState().favorites || [])
    .map((id) => engine.getOp(id))
    .filter((op) => op && operationVisible(op));
  if (_favSummaryCount) _favSummaryCount.textContent = String(favs.length);
  _favUl.replaceChildren(...(favs.length
    ? favs.map((op) => h('li', null, h('a', { class: 'min-nav-link', href: `#/op/${encodeURIComponent(op.id)}` }, opTitle(op))))
    : [h('li', null, h('small', null, L('暂无收藏', 'No favorites')))]));
}

export function syncActiveNavLink() {
  const r = appState.route;
  const activeHref = r.view === 'op' && r.opId ? `#/op/${encodeURIComponent(r.opId)}` : `#/${r.view}`;
  for (const [href, a] of _navLinks) {
    if (href === activeHref) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
}
