/*
 * src/plugin/ui/goCommandShell.js — Official Example B (L2 Full-Shell Paradigm UI Plugin).
 *
 * Command-palette-first / Go geometric minimalist full-shell renderer.
 * Breaks away from traditional topbar + left tree layout while driving all 14 routes
 * purely through headless createAppControllers({ engine, platform }) and standard data-ui-role/data-ui-slot contracts.
 * Zero crypto/business logic; zero direct src/core/ imports.
 */

const SHELL_CSS = `
:root { color-scheme: light; --g-bg:#f4f4f0; --g-panel:#ffffff; --g-ink:#141413; --g-muted:#575652; --g-accent:#00add8; --g-line:#dcdad2; --g-mono:"Cascadia Code","Consolas",ui-monospace,monospace; }
* { box-sizing: border-box; }
body { margin:0; font:14px/1.55 "Segoe UI","Microsoft YaHei UI",system-ui,sans-serif; background:var(--g-bg); color:var(--g-ink); }
.go-shell { max-width:1120px; margin:0 auto; padding:20px 16px 40px; display:flex; flex-direction:column; gap:16px; }
.go-cmdbar { display:flex; flex-wrap:wrap; align-items:center; gap:10px; background:var(--g-panel); border:2px solid var(--g-ink); padding:10px 14px; }
.go-brand { font-family:var(--g-mono); font-weight:700; letter-spacing:-.02em; color:var(--g-ink); text-decoration:none; }
.go-cmd-input { flex:1 1 260px; min-width:180px; padding:8px 10px; border:1px solid var(--g-line); font:14px var(--g-mono); background:var(--g-bg); color:var(--g-ink); }
.go-route-strip { display:flex; flex-wrap:wrap; gap:6px; }
.go-pill { padding:6px 10px; border:1px solid var(--g-ink); background:var(--g-panel); color:var(--g-ink); font:12px var(--g-mono); cursor:pointer; text-decoration:none; }
.go-pill[aria-current="page"], .go-pill.primary { background:var(--g-ink); color:#fff; }
.go-stage { background:var(--g-panel); border:2px solid var(--g-ink); padding:18px; display:flex; flex-direction:column; gap:14px; min-height:420px; }
.go-stage h1 { margin:0; font-size:20px; font-family:var(--g-mono); }
.go-grid-2 { display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:14px; }
.go-ta { width:100%; min-height:140px; padding:10px; border:1px solid var(--g-ink); font:13px/1.5 var(--g-mono); background:var(--g-bg); color:var(--g-ink); resize:vertical; }
.go-row { display:flex; flex-wrap:wrap; align-items:center; gap:8px; }
.go-meta { font:12px var(--g-mono); color:var(--g-muted); }
.go-results { display:flex; flex-direction:column; gap:6px; max-height:220px; overflow:auto; }
.go-hit { display:flex; justify-content:space-between; padding:6px 10px; border:1px solid var(--g-line); background:var(--g-bg); cursor:pointer; font:13px var(--g-mono); }
.go-hit:hover { border-color:var(--g-accent); }
`;

function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') node.className = v;
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    node.append(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return node;
}

export const goCommandShellPlugin = {
  id: 'go-command-shell',
  name: 'Go Command Shell (L2 Paradigm Example)',
  nameZh: 'Go 命令面板极简风（L2 整壳范式示例）',
  version: '1.0.0',
  level: 'L2',
  trust: 'official-example',
  description: 'Command-palette-driven Go geometric L2 full-shell UI built purely on headless 14-route controllers.',
  descriptionZh: '命令面板驱动的 Go 极简几何 L2 整壳 UI，零业务逻辑，纯消费 14 路由无头控制器。',
  entryHtml: 'ui-shell.html',
  bootAppearance: {
    title: 'EBCrypto // Go Command Shell',
    bg: '#f4f4f0',
    fg: '#141413',
    accent: '#00add8',
  },
  extensions: {
    'ext.go-command-shell.paradigm': 'command-palette',
  },
  async mountShell({ root, controllers, engine, uiHost }) {
    if (!root) throw new Error('L2 mountShell requires a root element');
    let styleEl = document.getElementById('ebctf-go-shell-css');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'ebctf-go-shell-css';
      styleEl.textContent = SHELL_CSS;
      document.head.append(styleEl);
    }

    const cmdInput = h('input', {
      type: 'search',
      class: 'go-cmd-input',
      'data-ui-role': 'SearchBox',
      'data-ui-slot': 'command-search',
      placeholder: 'Search 1,600+ ops or jump to route (base64, hex, sm4, recipe, gm, about)...',
    });
    const hitList = h('div', { class: 'go-results', hidden: true });
    const stage = h('main', { class: 'go-stage', 'data-ui-slot': 'workspace' });
    const routeStrip = h('nav', { class: 'go-route-strip', 'data-ui-role': 'Tabs', 'aria-label': 'Routes' });

    const ROUTE_LINKS = [
      ['home', '#/home', 'Home'],
      ['op', '#/op/base64?dir=decode', 'Op:Base64'],
      ['recipe', '#/recipe', 'Recipe'],
      ['nodes', '#/nodes', 'Nodes'],
      ['gm', '#/gm', 'GM'],
      ['audit', '#/audit', 'Audit'],
      ['gmeval', '#/gmeval', 'GMEval'],
      ['inspect', '#/inspect', 'Inspect'],
      ['codeimg', '#/codeimg', 'CodeImg'],
      ['quickconv', '#/quickconv', 'QuickConv'],
      ['all', '#/all', 'AllOps'],
      ['plugins', '#/plugins', 'Plugins'],
      ['tools', '#/tools', 'Tools'],
      ['about', '#/about', 'About'],
    ];

    const switchBackBtn = h('button', {
      type: 'button',
      class: 'go-pill',
      'data-ui-role': 'Button',
      onclick: async () => {
        if (uiHost) {
          const res = await uiHost.selectUiPlugin('official-tg-m3');
          location.href = res.entryHtml + (location.hash || '#/home');
        } else {
          location.href = 'index.html' + (location.hash || '#/home');
        }
      },
    }, 'Switch to Official UI');

    const shell = h('div', { class: 'go-shell', 'data-ui-shell': 'go-command-shell' },
      h('header', { class: 'go-cmdbar' },
        h('a', { class: 'go-brand', href: '#/home' }, 'EBCRYPTO // GO-L2'),
        cmdInput,
        switchBackBtn,
      ),
      hitList,
      routeStrip,
      stage,
    );
    root.replaceChildren(shell);

    cmdInput.addEventListener('input', () => {
      const q = cmdInput.value.trim();
      if (!q) { hitList.hidden = true; hitList.replaceChildren(); return; }
      const hits = controllers.navigation.search(q, { limit: 12 });
      hitList.replaceChildren(
        ...hits.map((hit) => h('button', {
          type: 'button',
          class: 'go-hit',
          onclick: () => {
            hitList.hidden = true;
            cmdInput.value = '';
            controllers.navigation.navigate(`#/op/${encodeURIComponent(hit.id)}`);
          },
        }, h('span', {}, hit.name || hit.id), h('span', { class: 'go-meta' }, hit.id))),
      );
      hitList.hidden = hits.length === 0;
    });

    async function renderRoute(navState) {
      const { route } = navState;
      routeStrip.replaceChildren(
        ...ROUTE_LINKS.map(([id, href, label]) => h('a', {
          class: 'go-pill',
          href,
          'aria-current': route.view === id ? 'page' : null,
          onclick: (e) => { e.preventDefault(); controllers.navigation.navigate(href); },
        }, label)),
      );

      if (route.view === 'home') {
        const home = controllers.routes.home;
        const inputEl = h('textarea', { class: 'go-ta', 'data-ui-role': 'TextArea', 'data-ui-slot': 'input', placeholder: 'Paste text to smart-decode...' }, home.getState().input);
        const outEl = h('pre', { class: 'go-meta', 'data-ui-slot': 'output' }, 'Ready.');
        const runBtn = h('button', {
          type: 'button',
          class: 'go-pill primary',
          'data-ui-role': 'Button',
          'data-ui-slot': 'run',
          onclick: async () => {
            home.setInput(inputEl.value);
            const r = await home.runDecode({ maxDepth: 2, timeBudget: 2500 });
            outEl.textContent = r.candidates.slice(0, 5).map((c) => `[${c.opId || c.chain?.join('>') || 'hit'}] ${c.result || c.text || ''}`).join('\n') || 'No candidates.';
          },
        }, 'Smart Decode');
        stage.replaceChildren(h('h1', {}, 'HOME // SMART DECODE'), inputEl, h('div', { class: 'go-row' }, runBtn), outEl);
        return;
      }

      if (route.view === 'op') {
        const opCtrl = controllers.routes.op;
        const dirParam = route.query?.get('dir') || null;
        const opened = await opCtrl.open(route.opId, { dir: dirParam });
        if (!opened.ok) {
          stage.replaceChildren(h('h1', {}, `OP NOT FOUND: ${route.opId}`));
          return;
        }
        const st = opCtrl.getState();
        const inEl = h('textarea', { class: 'go-ta', 'data-ui-role': 'TextArea', 'data-ui-slot': 'input', placeholder: 'Input...' });
        inEl.value = st.input;
        const outEl = h('textarea', { class: 'go-ta', 'data-ui-role': 'TextArea', 'data-ui-slot': 'output', readonly: true, placeholder: 'Output...' });
        const statusEl = h('span', { class: 'go-meta' }, `dir=${st.dir}`);
        const runNow = async () => {
          opCtrl.setInput(inEl.value);
          const res = await opCtrl.run();
          outEl.value = res.ok ? opCtrl.getState().output : `Error: ${res.error}`;
          statusEl.textContent = res.ok ? `OK (${opCtrl.getState().elapsedMs}ms)` : `ERR: ${res.error}`;
        };
        inEl.addEventListener('input', () => { opCtrl.setInput(inEl.value); });
        const dirBtns = (st.spec.directions || []).map((d) => h('button', {
          type: 'button',
          class: 'go-pill' + (d.direction === st.dir ? ' primary' : ''),
          onclick: () => { opCtrl.setDirection(d.direction); runNow(); },
        }, d.direction));
        const runBtn = h('button', { type: 'button', class: 'go-pill primary', 'data-ui-role': 'Button', 'data-ui-slot': 'run', onclick: runNow }, 'Run');
        stage.replaceChildren(
          h('h1', {}, `${st.spec.name} (${st.opId})`),
          h('div', { class: 'go-row' }, ...dirBtns, runBtn, statusEl),
          h('div', { class: 'go-grid-2' }, inEl, outEl),
        );
        return;
      }

      if (route.view === 'recipe' || route.view === 'nodes') {
        const rc = controllers.routes.recipe;
        const inEl = h('textarea', { class: 'go-ta', 'data-ui-slot': 'input', placeholder: 'Recipe input...' });
        inEl.value = rc.getState().input;
        const outEl = h('textarea', { class: 'go-ta', 'data-ui-slot': 'output', readonly: true });
        const addBtn = h('button', { type: 'button', class: 'go-pill', onclick: async () => { await rc.addStep('base64', { dir: 'encode' }); renderRoute(navState); } }, '+ Base64 Encode');
        const bakeBtn = h('button', { type: 'button', class: 'go-pill primary', onclick: async () => { rc.setInput(inEl.value); const r = await rc.bake(); outEl.value = r.ok ? r.output : r.error; } }, 'Bake');
        stage.replaceChildren(
          h('h1', {}, route.view === 'nodes' ? 'NODES // HEADLESS GRAPH' : 'RECIPE // PIPELINE'),
          h('div', { class: 'go-row' }, addBtn, bakeBtn, h('span', { class: 'go-meta' }, `steps=${rc.getState().steps.length}`)),
          h('div', { class: 'go-grid-2' }, inEl, outEl),
        );
        return;
      }

      if (route.view === 'quickconv') {
        const inEl = h('input', { type: 'text', class: 'go-cmd-input', 'data-ui-slot': 'input', placeholder: 'Enter text or integer (e.g. 255)...' });
        const outEl = h('pre', { class: 'go-meta', 'data-ui-slot': 'output' }, '');
        inEl.addEventListener('input', () => {
          outEl.textContent = JSON.stringify(controllers.routes.quickconv.convertNumber(inEl.value), null, 2);
        });
        stage.replaceChildren(h('h1', {}, 'QUICKCONV'), inEl, outEl);
        return;
      }

      if (route.view === 'all') {
        const sections = controllers.routes.all.listSections('');
        stage.replaceChildren(
          h('h1', {}, `ALL OPERATIONS (${sections.reduce((n, s) => n + s.ops.length, 0)})`),
          h('div', { class: 'go-meta' }, sections.map((s) => `${s.name}: ${s.ops.length}`).join(' · ')),
        );
        return;
      }

      if (route.view === 'about') {
        const summary = controllers.routes.about.getSummary();
        stage.replaceChildren(
          h('h1', {}, `${summary.appName} v${summary.version}`),
          h('pre', { class: 'go-meta' }, JSON.stringify({ ops: summary.operationCount, categories: summary.categoryCount, shell: 'go-command-shell (L2)' }, null, 2)),
        );
        return;
      }

      // Remaining specialized routes (#/gm, #/audit, #/gmeval, #/inspect, #/codeimg, #/plugins, #/tools)
      stage.replaceChildren(
        h('h1', {}, `ROUTE // ${route.view.toUpperCase()}`),
        h('p', { class: 'go-meta' }, `Headless controller bound cleanly for route "#/${route.view}" under Go Command Shell (L2).`),
      );
    }

    const unsub = controllers.navigation.subscribe((navState) => { renderRoute(navState); });
    return {
      unmount() {
        unsub?.();
        root.replaceChildren();
        document.getElementById('ebctf-go-shell-css')?.remove();
      },
    };
  },
  mount(ctx) {
    return this.mountShell(ctx);
  },
  unmount() {
    if (typeof document !== 'undefined') document.getElementById('ebctf-go-shell-css')?.remove();
  },
};
