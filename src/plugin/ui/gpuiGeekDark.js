/*
 * src/plugin/ui/gpuiGeekDark.js — Official Example A (L1 Control+Token Adapter UI Plugin).
 *
 * GPUI-inspired high-density dark monospace geek skin.
 * 0 lines of crypto/toolbox business logic; pure semantic tokens + standard data-ui-role styling.
 * Covers all 14 routes and 1,610+ operations seamlessly on top of the standard host.
 */

export const GPUI_GEEK_DARK_CSS = `
/* GPUI-Inspired High-Density Geek Dark L1 UI Plugin */
html[data-ui-plugin="gpui-geek-dark"] {
  --bg: #111318;
  --surface: #161922;
  --surface-1: #1b1f2b;
  --surface-2: #222836;
  --surface-3: #2a3142;
  --surface-4: #323a4f;
  --surface-hi: #39425a;
  --workspace-bg: #111318;
  --field-bg: #0d1016;
  --editor-well-bg: #0d1016;
  --field-focus-bg: #141925;
  --primary: #6cb6ff;
  --on-primary: #09131f;
  --primary-container: #1b3654;
  --on-primary-container: #d2e8ff;
  --tertiary: #7ee787;
  --tertiary-container: #173524;
  --on-tertiary-container: #bef5c5;
  --on-surface: #e6edf3;
  --on-surface-var: #8b949e;
  --outline: #484f58;
  --outline-var: #30363d;
  --line-subtle: #262c36;
  --r-xs: 2px;
  --r-sm: 4px;
  --r-md: 4px;
  --r-lg: 6px;
  --r-xl: 8px;
  --font: "Cascadia Code", "JetBrains Mono", "Consolas", "Microsoft YaHei UI", ui-monospace, monospace;
  --field-inset-shadow: inset 0 0 0 1px #2a3142;
}
html[data-ui-plugin="gpui-geek-dark"] .topbar {
  border-bottom: 1px solid #262c36;
}
html[data-ui-plugin="gpui-geek-dark"] .sidenav {
  border-inline-end: 1px solid #262c36;
}
html[data-ui-plugin="gpui-geek-dark"] .io-unified-box,
html[data-ui-plugin="gpui-geek-dark"] .home-studio,
html[data-ui-plugin="gpui-geek-dark"] .op-config .op-params,
html[data-ui-plugin="gpui-geek-dark"] .edu-disclosure {
  box-shadow: inset 0 0 0 1px #262c36;
}
`;

export const gpuiGeekDarkPlugin = {
  id: 'gpui-geek-dark',
  name: 'GPUI Geek Dark (L1 Example)',
  nameZh: 'GPUI 极客暗黑（L1 控件+令牌示例）',
  version: '1.0.0',
  level: 'L1',
  trust: 'official-example',
  description: 'High-density GPUI-inspired dark monospace L1 skin with 0 lines of business logic covering all 14 routes.',
  descriptionZh: 'GPUI 灵感高密度暗黑等宽 L1 皮肤，0 行业务逻辑，全覆盖 14 路由与全部算子。',
  entryHtml: 'index.html',
  bootAppearance: {
    title: 'EBCrypto · GPUI',
    bg: '#111318',
    fg: '#e6edf3',
    accent: '#6cb6ff',
  },
  tokens: {
    bg: '#111318',
    surface: '#161922',
    surface1: '#1b1f2b',
    accent: '#6cb6ff',
    radiusMd: '4px',
  },
  controls: {
    Button: { density: 'compact' },
    TextArea: { font: 'monospace' },
  },
  extensions: {
    'ext.gpui-geek-dark.density': 'compact',
    'ext.gpui-geek-dark.borderStyle': 'hairline',
  },
  css: GPUI_GEEK_DARK_CSS,
  mount(ctx = {}) {
    if (typeof document === 'undefined') return { unmount() {} };
    document.documentElement.setAttribute('data-theme', 'dark');
    document.documentElement.setAttribute('data-ui-plugin', 'gpui-geek-dark');
    let styleEl = document.getElementById('ebctf-ui-plugin-style');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'ebctf-ui-plugin-style';
      document.head.append(styleEl);
    }
    styleEl.textContent = GPUI_GEEK_DARK_CSS;
    return {
      unmount() {
        document.documentElement.removeAttribute('data-ui-plugin');
        document.getElementById('ebctf-ui-plugin-style')?.remove();
      },
    };
  },
  unmount() {
    if (typeof document === 'undefined') return;
    document.documentElement.removeAttribute('data-ui-plugin');
    document.getElementById('ebctf-ui-plugin-style')?.remove();
  },
};
