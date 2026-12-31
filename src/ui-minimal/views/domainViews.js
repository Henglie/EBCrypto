/*
 * src/ui-minimal/views/domainViews.js — Headless-driven domain routes:
 *   #/inspect, #/codeimg, #/quickconv, #/all, #/plugins, #/tools, #/about
 */
import {
  engine,
  controllers,
  h,
  L,
  opTitle,
  catTitle,
  navigate,
  categoryVisible,
  operationVisible,
  ctfFeaturesHidden,
  setCtfFeaturesHidden,
  nodeViewEnabled,
  setNodeViewEnabled,
  switchUiShell,
} from '../dom.js';

export function renderInspectView(host) {
  const ctrl = controllers.routes.inspect;
  const inEl = h('textarea', {
    class: 'min-io-area',
    'data-ui-role': 'TextArea',
    'data-ui-slot': 'input',
    placeholder: L('粘贴任意文本查看码点、UTF-8 十六进制及零宽不可见字符…', 'Paste text to inspect codepoints, UTF-8 hex & invisible characters...'),
  });
  const outEl = h('pre', { class: 'min-hit-out', 'data-ui-slot': 'output' }, '');
  const run = async () => {
    const info = await ctrl.analyzeText(inEl.value);
    outEl.textContent = JSON.stringify(info, null, 2);
  };
  inEl.addEventListener('input', run);
  host.replaceChildren(
    h('section', { class: 'min-section' },
      h('h1', null, L('字符与十六进制显示器', 'Character & Hex Inspector')),
      inEl,
      h('div', { class: 'min-row' }, h('button', { type: 'button', 'data-ui-role': 'Button', 'data-ui-slot': 'run', onclick: run }, L('分析', 'Inspect'))),
      outEl,
    ),
  );
}

export function renderCodeImageView(host) {
  const ctrl = controllers.routes.codeimg;
  const qEl = h('input', {
    type: 'search',
    'data-ui-role': 'SearchBox',
    placeholder: L('按名称/特征筛选图形密码（猪圈、盲文、旗语、跳舞小人…）', 'Filter graphic ciphers (pigpen, braille, semaphore...)'),
  });
  const listEl = h('div', { class: 'min-grid-2' });
  const render = async () => {
    const manifest = await ctrl.loadManifest();
    const rawItems = Array.isArray(manifest?.images) ? manifest.images : [];
    const q = qEl.value.trim().toLowerCase();
    const items = q
      ? rawItems.filter((it) => `${it.id || ''} ${it.name || ''} ${it.nameEn || ''} ${it.desc || ''} ${(it.tags || []).join(' ')}`.toLowerCase().includes(q))
      : rawItems;
    listEl.replaceChildren(...items.slice(0, 80).map((it) => h('div', { class: 'min-card' },
      h('strong', null, L(it.name || it.id, it.nameEn || it.name || it.id)),
      h('small', null, it.desc || it.category || ''),
      it.opId ? h('button', { type: 'button', onclick: () => navigate(`#/op/${encodeURIComponent(it.opId)}`) }, L('打开算子', 'Open Op')) : null,
    )));
  };
  qEl.addEventListener('input', render);
  render();
  host.replaceChildren(
    h('section', { class: 'min-section' },
      h('h1', null, L('图形编码查询', 'Graphic Code Reference')),
      qEl,
      listEl,
    ),
  );
}

export function renderQuickConvView(host) {
  const ctrl = controllers.routes.quickconv;
  const numIn = h('input', {
    type: 'text',
    'data-ui-slot': 'input',
    placeholder: L('输入十进制 / 0x十六进制 / 0b二进制 / ASCII 文本…', 'Enter decimal, 0xHex, 0bBin, or text...'),
  });
  const outEl = h('pre', { class: 'min-hit-out', 'data-ui-slot': 'output' }, '');
  const update = () => {
    const v = numIn.value.trim();
    if (!v) { outEl.textContent = ''; return; }
    outEl.textContent = JSON.stringify(ctrl.convertNumber(v), null, 2);
  };
  numIn.addEventListener('input', update);
  host.replaceChildren(
    h('section', { class: 'min-section' },
      h('h1', null, L('快速换算', 'Quick Converter')),
      numIn,
      outEl,
    ),
  );
}

export function renderAllOpsView(host) {
  const qEl = h('input', {
    type: 'search',
    'data-ui-role': 'SearchBox',
    placeholder: L('筛选全部算法…', 'Filter all operations...'),
  });
  const bodyEl = h('div', { class: 'min-section' });
  const render = () => {
    const q = qEl.value.trim().toLowerCase();
    const groups = engine.CATEGORIES.filter((c) => categoryVisible(c)).map((cat) => {
      const ops = engine.getOpsByCat(cat.id).filter((op) => {
        if (!operationVisible(op)) return false;
        if (!q) return true;
        return op.id.toLowerCase().includes(q) || opTitle(op).toLowerCase().includes(q);
      });
      if (!ops.length) return null;
      return h('details', { class: 'min-disclosure', open: Boolean(q) },
        h('summary', null, `${catTitle(cat)} (${ops.length})`),
        h('div', { class: 'min-row' }, ...ops.map((op) =>
          h('a', { href: `#/op/${encodeURIComponent(op.id)}` }, opTitle(op)),
        )),
      );
    }).filter(Boolean);
    bodyEl.replaceChildren(...groups);
  };
  qEl.addEventListener('input', render);
  render();
  host.replaceChildren(
    h('section', { class: 'min-section' },
      h('h1', null, L(`全部算法（${engine.OPS.length}）`, `All Operations (${engine.OPS.length})`)),
      qEl,
      bodyEl,
    ),
  );
}

export function renderPluginsView(host) {
  const ctfCheck = h('input', {
    type: 'checkbox',
    checked: ctfFeaturesHidden(),
    onchange: () => setCtfFeaturesHidden(ctfCheck.checked),
  });
  const nodeCheck = h('input', {
    type: 'checkbox',
    checked: nodeViewEnabled(),
    onchange: () => setNodeViewEnabled(nodeCheck.checked),
  });
  host.replaceChildren(
    h('section', { class: 'min-section' },
      h('h1', null, L('扩展与 UI 插件', 'Extensions & UI Plugins')),
      h('div', { class: 'min-card' },
        h('strong', null, L('展示偏好', 'Presentation Preferences')),
        h('label', { class: 'min-row' }, ctfCheck, L('屏蔽 CTF 相关功能', 'Hide CTF-specific Features')),
        h('label', { class: 'min-row' }, nodeCheck, L('启用节点图视图', 'Enable Node Graph View')),
      ),
      h('div', { class: 'min-card' },
        h('strong', null, L('UI 皮肤外壳切换', 'Switch UI Shell')),
        h('div', { class: 'min-row' },
          h('button', { type: 'button', onclick: () => switchUiShell('official-tg-m3', 'index.html') }, L('官方默认 M3UI', 'Official M3UI')),
          h('button', { type: 'button', onclick: () => switchUiShell('gpui-geek-dark', 'index.html') }, L('GPUI 极客暗黑 (L1)', 'GPUI Geek Dark (L1)')),
          h('button', { type: 'button', onclick: () => switchUiShell('go-command-shell', 'ui-shell.html') }, L('Go 命令面板 (L2)', 'Go Command Shell (L2)')),
        ),
      ),
    ),
  );
}

export async function renderToolsView(host) {
  const outEl = h('pre', { class: 'min-hit-out' }, L('点击检测本地桥状态（127.0.0.1）。', 'Click to check local bridge (127.0.0.1).'));
  const checkBtn = h('button', {
    type: 'button',
    onclick: async () => {
      const res = await controllers.routes.tools.probeBridge();
      outEl.textContent = JSON.stringify(res, null, 2);
    },
  }, L('检测本地桥', 'Check Local Bridge'));
  host.replaceChildren(
    h('section', { class: 'min-section' },
      h('h1', null, L('本地工具与桥接状态', 'Local Tools & Bridge')),
      h('div', { class: 'min-row' }, checkBtn),
      outEl,
    ),
  );
}

export function renderAboutView(host) {
  const summary = controllers.routes.about.getSummary();
  const contributors = Array.isArray(summary.contributors) ? summary.contributors : [];
  const tNote = (key) => {
    if (!key) return '';
    const v = engine.i18n.t(key);
    return v && v !== key ? v : '';
  };
  host.replaceChildren(
    h('section', { class: 'min-section' },
      h('h1', null, `${summary.appName} v${summary.version}`),
      h('div', { class: 'min-card' },
        h('p', null, L('跨平台编解码与密码学工具箱（极简原生外壳）。', 'Cross-platform codec and cryptography toolbox (Minimal Native Shell).')),
        h('p', null, L(`已注册算子：${summary.operationCount} · 分类：${summary.categoryCount}`, `Operations: ${summary.operationCount} · Categories: ${summary.categoryCount}`)),
        h('p', null, L('开源协议：Apache-2.0（部分组件独立许可）。', 'License: Apache-2.0 (see repository notices).')),
      ),
      h('div', { class: 'min-card' },
        h('strong', null, L('贡献者', 'Contributors')),
        summary.founder ? h('p', null, `${summary.founder.name} — ${tNote(summary.founder.tierKey) || L('发起人', 'Founder')}`) : null,
        h('ul', { class: 'min-nav-list' },
          ...contributors.map((c) => {
            const note = tNote(c.noteKey);
            return h('li', null, note ? `${c.name}：${note}` : c.name);
          }),
        ),
      ),
    ),
  );
}
