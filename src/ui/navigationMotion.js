import { motionAllowed, disclosureTravel } from './expressiveMotion.js';
import { getMotionSpeed } from './motionPreferences.js';

// Navigation owns only presentation. Callers cancel work and save drafts before
// requesting a page; rendering and input identity never belong to a timer.
const active = new Set();
const menus = new WeakMap();
const sidebars = new WeakMap();
const enabled = () => motionAllowed() && !document.hidden;

/** Fix the sibling at its destination width while the rail moves. Its editors,
 * font layout and rounded surfaces are laid out once, not every animation frame. */
export function resizeNavigation(nav, workspace, update) {
  const start = nav.getBoundingClientRect().width;
  sidebars.get(nav)?.finish();
  const saved = { transition: nav.style.transition, flex: workspace.style.flex, width: workspace.style.width,
    overflow: nav.parentElement.style.overflow };
  nav.style.transition = 'none';
  update();
  const end = nav.getBoundingClientRect().width;
  const width = workspace.getBoundingClientRect().width;
  let animation;
  const entry = { sidebar: true, finish() {
    if (sidebars.get(nav) !== entry) return;
    animation?.cancel(); active.delete(entry); sidebars.delete(nav);
    nav.style.transition = saved.transition;
    workspace.style.flex = saved.flex; workspace.style.width = saved.width;
    nav.parentElement.style.overflow = saved.overflow;
  } };
  sidebars.set(nav, entry);
  if (!enabled() || !nav.animate || start === end) { entry.finish(); return; }
  workspace.style.flex = `0 0 ${width}px`; workspace.style.width = `${width}px`;
  nav.parentElement.style.overflow = 'hidden';
  animation = nav.animate([{ width: `${start}px` }, { width: `${end}px` }],
    { duration: 200 * getMotionSpeed(), easing: 'ease', fill: 'both' });
  animation.id = 'navigation-rail'; active.add(entry); animation.onfinish = () => entry.finish();
}

export function setNavigationExpanded(node, expanded, { immediate = false } = {}) {
  const old = menus.get(node);
  const height = node.hidden ? 0 : node.getBoundingClientRect().height;
  const shown = getComputedStyle(node);
  const from = Object.fromEntries(['paddingTop', 'paddingBottom', 'marginTop', 'marginBottom']
    .map(key => [key, node.hidden ? '0px' : shown[key]]));
  old?.cancel();
  node.hidden = false;
  const css = getComputedStyle(node);
  const full = node.scrollHeight;
  const travel = disclosureTravel(node, full);
  const start = disclosureTravel(node, height);
  const end = expanded ? travel : 0;
  const savedOverflow = old?.overflow ?? node.style.overflow;
  node.inert = !expanded;
  let animation;
  const entry = {
    overflow: savedOverflow,
    cancel() { animation?.cancel(); active.delete(entry); },
    finish() {
      if (menus.get(node) !== entry) return;
      entry.cancel(); menus.delete(node);
      node.hidden = !expanded;
      node.inert = !expanded;
      node.style.overflow = savedOverflow;
    },
  };
  menus.set(node, entry);
  if (immediate || !enabled() || !node.animate || !node.isConnected) { entry.finish(); return; }
  node.style.overflow = 'hidden';
  const remaining = old ? Math.min(1, Math.abs(end - start) / Math.max(travel, start, 1)) : 1;
  animation = node.animate([
    { height: `${start}px`, ...from },
    { height: `${end}px`, paddingTop: expanded ? css.paddingTop : '0px', paddingBottom: expanded ? css.paddingBottom : '0px',
      marginTop: expanded ? css.marginTop : '0px', marginBottom: expanded ? css.marginBottom : '0px' },
  ], { duration: 200 * remaining * getMotionSpeed(), easing: 'ease-in-out', fill: 'both' });
  animation.id = 'navigation-disclosure';
  active.add(entry); animation.onfinish = () => entry.finish();
}

export function createPageTransition(host) {
  let current = null;
  function cancel() {
    if (!current) return;
    const old = current; current = null;
    cancelAnimationFrame(old.frame);
    for (const animation of old.animations) animation.cancel(); active.delete(old);
  }
  function show(render, { enter = true, operation = false, regions = () => host.children } = {}) {
    cancel();
    const entry = { animations: [], frame: 0,
      finish() {
        if (current !== entry) return;
        cancel();
      },
    };
    current = entry;
    active.add(entry);
    function reveal() {
      if (current !== entry) return;
      if (!enter || !enabled() || !host.animate) { entry.finish(); return; }
      // Start after mounting/first-frame geometry. Keeping content visible
      // avoids a blank interval while the application prepares the next view.
      entry.frame = requestAnimationFrame(() => {
        if (current !== entry) return;
        if (!enabled()) { entry.finish(); return; }
        entry.animations = [...regions()].filter(node => host.contains(node) && !node.hidden).map((node, index) => {
          const animation = node.animate([
            { opacity: .82 },
            { opacity: 1 },
          ], { duration: 180 * getMotionSpeed(), delay: Math.min(index, 2) * 20 * getMotionSpeed(),
            easing: 'cubic-bezier(0.2, 0, 0, 1)', fill: 'both' });
          animation.id = operation ? 'page-op-enter' : 'page-reveal';
          return animation;
        });
        if (!entry.animations.length) { entry.finish(); return; }
        entry.animations.at(-1).onfinish = () => entry.finish();
      });
    }
    let rendered;
    try { rendered = render(); } catch (error) { entry.finish(); throw error; }
    if (rendered?.then) rendered.then(reveal, () => entry.finish()); else reveal();
  }
  return { show, cancel, finish() { current?.finish(); } };
}

function finish() { for (const entry of [...active]) entry.finish(); }
if (typeof document !== 'undefined') {
  new MutationObserver(() => { if (!motionAllowed()) finish(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', () => { if (document.hidden) finish(); });
  window.addEventListener('pagehide', finish);
  window.addEventListener('resize', () => { for (const entry of [...active]) if (entry.sidebar) entry.finish(); });
}
