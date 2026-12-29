/*
 * src/plugin/ui/builtins.js — Official Built-in & Example UI Plugin Manifests.
 *
 * #1 official-tg-m3   (Official Built-in Telegram M3UI — default, high-security recommended)
 * #2 official-minimal (Official Built-in Minimal Native UI — high-security recommended)
 * #3 gpui-geek-dark   (Official Example A — L1 Control+Token Adapter)
 * #4 go-command-shell (Official Example B — L2 Full-Shell Paradigm)
 */
import { gpuiGeekDarkPlugin } from './gpuiGeekDark.js';
import { goCommandShellPlugin } from './goCommandShell.js';

export const officialTgM3Plugin = {
  id: 'official-tg-m3',
  name: 'Official Telegram M3UI (Default)',
  nameZh: '官方默认 · Telegram 风格 M3UI',
  version: '0.2.0-beta',
  level: 'L2',
  trust: 'official-builtin',
  description: 'Official default Terracotta-Red Telegram-style flat M3UI with analytical GPU springs and unified squircle radii. Recommended for high-security use.',
  descriptionZh: '官方内置默认陶土红 Telegram 风格扁平 M3UI，含解析弹簧动效与统一连续圆角。高保密/涉密场景推荐基线。',
  entryHtml: 'index.html',
  bootAppearance: {
    title: '码小妹 · EBCrypto',
    bg: '#faf7f3',
    fg: '#181613',
    accent: '#8f3d33',
  },
  extensions: {
    'ext.tg-m3.springPhysics': true,
    'ext.tg-m3.continuousCorners': true,
    'ext.tg-m3.namedThemes': 30,
  },
  mount() { return { unmount() {} }; },
  mountShell() { return { unmount() {} }; },
  unmount() {},
};

export const officialMinimalPlugin = {
  id: 'official-minimal',
  name: 'Official Minimal Native UI',
  nameZh: '官方极简原生 UI（零主题/零字体）',
  version: '0.2.0-beta',
  level: 'L2',
  trust: 'official-builtin',
  description: 'Pure native browser HTML controls with zero custom themes or fonts. Recommended for high-security and constrained environments.',
  descriptionZh: '纯浏览器原生标准控件，零主题零字体，高保密/涉密及低性能环境推荐基线。',
  entryHtml: 'minimal.html',
  bootAppearance: {
    title: 'EBCrypto Minimal',
    bg: '#ffffff',
    fg: '#111111',
    accent: '#222222',
  },
  extensions: {},
  mount() { return { unmount() {} }; },
  mountShell() { return { unmount() {} }; },
  unmount() {},
};

export const BUILTIN_UI_PLUGINS = Object.freeze([
  officialTgM3Plugin,
  officialMinimalPlugin,
  gpuiGeekDarkPlugin,
  goCommandShellPlugin,
]);
