import { mountNodeView } from './index.js';
import { tNv } from './core.js';
import { el } from './ui/dom.js';
import { icon } from '../ui/icons.js';
import { t } from '../i18n/index.js';

function labelOf(key, fallback) {
  const val = t(key);
  return val && val !== key ? val : fallback;
}

function msym(name) {
  const glyph = el('span', { class: 'msym', 'aria-hidden': 'true' });
  glyph.innerHTML = icon(name);
  return glyph;
}

export async function renderNodeRoute(host, { signal } = {}) {
  const shell = el('div', { class: 'nv-route' });
  host.classList.add('ws-node-mode');
  host.append(shell);
  const handle = await mountNodeView(shell, { signal, standalone: true });
  if (!handle || signal?.aborted) { handle?.destroy(); shell.remove(); host.classList.remove('ws-node-mode'); return null; }

  const viewSwitch = el('div', {
    class: 'dir-seg recipe-view-switch nv-route-switch',
    role: 'tablist',
    'data-segment-key': 'recipe-view-switch',
    'aria-label': labelOf('ui.recipe.viewSwitch', tNv('nv.work.title')),
  });
  const flowTab = el('button', {
    type: 'button',
    role: 'tab',
    class: '',
    'aria-selected': 'false',
    'data-view': 'flow',
    onclick: () => {
      if (location.hash !== '#/recipe') location.hash = '#/recipe';
    },
  }, msym('account_tree'), el('span', { text: labelOf('ui.recipe.viewFlow', tNv('nv.work.backToFlow')) }));
  const nodeTab = el('button', {
    type: 'button',
    role: 'tab',
    class: 'on',
    'aria-selected': 'true',
    'data-view': 'node',
  }, msym('hub'), el('span', { text: labelOf('ui.recipe.viewNode', tNv('nv.work.title')) }));
  viewSwitch.append(flowTab, nodeTab);

  const header = el('header', { class: 'nv-route-title' },
    el('h1', { class: 'nv-route-heading', text: tNv('nv.work.title') }),
    viewSwitch);
  shell.prepend(header);
  return { ...handle, destroy() { handle.destroy(); shell.remove(); host.classList.remove('ws-node-mode'); } };
}
