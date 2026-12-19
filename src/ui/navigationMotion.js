import { MOTION, motionAllowed, setDisclosure } from './expressiveMotion.js';
import { getMotionSpeed } from './motionPreferences.js';

// Navigation owns only presentation. Callers cancel work and save drafts before
// requesting a page; rendering and input identity never belong to a timer.
const active = new Set();
const sidebars = new WeakMap();
const enabled = () => motionAllowed() && !document.hidden;
let firstPaintDone = typeof requestAnimationFrame !== 'function';
if (!firstPaintDone) {
  requestAnimationFrame(() => { firstPaintDone = true; });
}

/** True FLIP sidebar toggle with native GPU compositor spring glide (zero per-frame width reflow). */
export function resizeNavigation(nav, workspace, update) {
  const start = nav.getBoundingClientRect().width;
  const wsStart = workspace ? workspace.getBoundingClientRect().left : 0;
  sidebars.get(nav)?.finish();
  const saved = {
    transition: nav.style.transition,
    willChange: nav.style.willChange,
    wsWillChange: workspace?.style.willChange || '',
  };
  nav.style.transition = 'none';
  update();
  const end = nav.getBoundingClientRect().width;
  const wsEnd = workspace ? workspace.getBoundingClientRect().left : 0;
  const animations = [];
  const entry = {
    sidebar: true,
    finish() {
      if (sidebars.get(nav) !== entry) return;
      for (const a of animations) a.cancel();
      active.delete(entry);
      sidebars.delete(nav);
      nav.style.transition = saved.transition;
      nav.style.willChange = saved.willChange;
      if (workspace) workspace.style.willChange = saved.wsWillChange;
    },
  };
  sidebars.set(nav, entry);
  if (!enabled() || !nav.animate || start === end) { entry.finish(); return; }
  const rtl = getComputedStyle(nav).direction === 'rtl';
  const dir = rtl ? -1 : 1;
  const delta = start - end;
  const duration = 270 * getMotionSpeed();
  nav.style.willChange = 'opacity, transform';
  const navShift = Math.max(-44, Math.min(44, delta * 0.25)) * dir;
  const navAnim = nav.animate([
    { opacity: 0.72, transform: `translate3d(${navShift}px, 0, 0)` },
    { opacity: 1, transform: 'translate3d(0, 0, 0)' },
  ], { duration, easing: MOTION.enterEase, fill: 'both' });
  navAnim.id = 'navigation-rail';
  animations.push(navAnim);
  if (workspace?.animate) {
    const wsDx = Math.max(-280, Math.min(280, wsStart - wsEnd));
    if (Math.abs(wsDx) > 1) {
      workspace.style.willChange = 'transform';
      const wsAnim = workspace.animate([
        { transform: `translate3d(${wsDx}px, 0, 0)` },
        { transform: 'translate3d(0, 0, 0)' },
      ], { duration, easing: MOTION.enterEase, fill: 'both' });
      wsAnim.id = 'navigation-rail-workspace';
      animations.push(wsAnim);
    }
  }
  active.add(entry);
  navAnim.onfinish = () => entry.finish();
}

export function setNavigationExpanded(node, expanded, { immediate = false } = {}) {
  setDisclosure(node, expanded, { immediate: immediate || !firstPaintDone });
}

const listMotion = new WeakMap();
const limit = 24;
function listItems(host, key) {
  return [...host.children].filter(node => node.dataset[key]).slice(0, limit);
}

/** Measure presented positions before replacement; only persistent identities move. */
export function captureListPositions(host, key) {
  if (!host?.isConnected || !enabled()) return null;
  const viewport = host.getBoundingClientRect();
  const result = new Map();
  for (const node of listItems(host, key)) {
    const { top, bottom, left } = node.getBoundingClientRect();
    if (bottom >= Math.max(0, viewport.top) && top <= Math.min(innerHeight, viewport.bottom)) {
      result.set(node.dataset[key], { top, left });
    }
  }
  return result;
}

export function animateListPositions(host, key, before, insertedKey) {
  if (!before || !enabled() || !host.animate) return;
  const items = listItems(host, key);
  for (const item of items) listMotion.get(item)?.finish();
  const frames = items.map(node => {
    const id = node.dataset[key];
    const old = before.get(id);
    const { top, left, bottom } = node.getBoundingClientRect();
    if (bottom < 0 || top > innerHeight) return null;
    if (!old) return id === insertedKey ? { node, dx: 0, dy: 7, inserted: true } : null;
    const dx = Math.max(-64, Math.min(64, old.left - left)), dy = Math.max(-160, Math.min(160, old.top - top));
    return Math.abs(dx) + Math.abs(dy) > 1 ? { node, dx, dy } : null;
  });
  for (const frame of frames) {
    if (!frame) continue;
    const { node, dx, dy, inserted } = frame;
    const animation = node.animate([
      { transform: `translate3d(${dx}px,${dy}px,0)`, ...(inserted && { opacity: .68 }) },
      { transform: 'translate3d(0,0,0)', ...(inserted && { opacity: 1 }) },
    ], { duration: 220 * getMotionSpeed(), easing: MOTION.stateEase, fill: 'both' });
    animation.id = 'list-reflow';
    const entry = { finish() { animation.cancel(); listMotion.delete(node); active.delete(entry); } };
    listMotion.set(node, entry); active.add(entry);
    animation.onfinish = animation.oncancel = entry.finish;
  }
}

export function initScrollElevation(scroller, topbar) {
  if (!scroller || !topbar) return;
  const sync = () => topbar.toggleAttribute('data-workspace-scrolled', scroller.scrollTop > 2);
  scroller.addEventListener('scroll', sync, { passive: true });
  sync();
}

export function createPageTransition(host) {
  let current = null;
  function cancel() {
    if (!current) return;
    const old = current;
    current = null;
    for (const { node, willChange, animation } of old.items) {
      animation.cancel();
      if (node.isConnected) node.style.willChange = willChange;
    }
    active.delete(old);
  }
  function show(render, { enter = true, operation = false, direction = 1, regions = () => host.children } = {}) {
    cancel();
    const entry = {
      items: [],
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
      // The desktop stays anchored. Narrow layout gets a short logical push,
      // never a full-screen sweep or a wait for the previous page to exit.
      const speed = getMotionSpeed();
      const duration = 180 * speed;
      const dx = matchMedia('(max-width: 860px)').matches
        ? direction * (getComputedStyle(host).direction === 'rtl' ? -1 : 1) * (operation ? 8 : 12) : 0;
      entry.items = [...regions()].filter(node => host.contains(node) && !node.hidden).slice(0, 8).map((node, index) => {
        const willChange = node.style.willChange;
        node.style.willChange = dx ? 'opacity, transform' : 'opacity';
        const animation = node.animate(dx
          ? [{ opacity: .87, transform: `translate3d(${dx}px,0,0)` }, { opacity: 1, transform: 'translate3d(0,0,0)' }]
          : [{ opacity: .87 }, { opacity: 1 }], {
          duration,
          delay: Math.min(index, 2) * 20 * speed,
          easing: MOTION.stateEase,
          fill: 'both',
        });
        animation.id = operation ? 'page-op-enter' : 'page-reveal';
        return { node, willChange, animation };
      });
      if (!entry.items.length) { entry.finish(); return; }
      entry.items.at(-1).animation.onfinish = () => entry.finish();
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
