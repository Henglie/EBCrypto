import { MOTION, motionAllowed } from './expressiveMotion.js';
import { getMotionSpeed } from './motionPreferences.js';

// Navigation owns only presentation. Callers cancel work and save drafts before
// requesting a page; rendering and input identity never belong to a timer.
const active = new Set();
const menus = new WeakMap();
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

/** True GPU compositor FLIP + clip-path navigation disclosure (zero per-frame height reflow,
 * following sidebar items glide smoothly at 120Hz instead of snapping). */
export function setNavigationExpanded(node, expanded, { immediate = false } = {}) {
  const old = menus.get(node);
  const wasHidden = node.hidden;
  const savedOrigin = old?.transformOrigin ?? node.style.transformOrigin;
  const savedWillChange = old?.willChange ?? node.style.willChange;
  // Direct initial-route entry before first paint settles immediately without layout thrashing.
  const settleNow = immediate || !enabled() || !node.animate || !node.isConnected
    || (!firstPaintDone && expanded && wasHidden && !old);

  if (settleNow) {
    old?.cancel();
    menus.delete(node);
    node.hidden = !expanded;
    node.inert = !expanded;
    node.style.transformOrigin = savedOrigin;
    node.style.willChange = savedWillChange;
    return;
  }

  const css = old || !expanded ? getComputedStyle(node) : null;
  const parsedOpacity = css ? Number.parseFloat(css.opacity) : NaN;
  const startOpacity = old && Number.isFinite(parsedOpacity) ? parsedOpacity : (expanded ? 0 : 1);
  const startTransform = old && css?.transform && css.transform !== 'none'
    ? css.transform
    : (expanded ? 'translate3d(0, -8px, 0)' : 'translate3d(0, 0, 0)');
  old?.cancel();

  const siblings = [];
  if (!old && node.parentElement) {
    let sib = node.nextElementSibling;
    while (sib && siblings.length < 18) {
      if (!sib.hidden) siblings.push(sib);
      sib = sib.nextElementSibling;
    }
  }
  const refSib = siblings[0] || null;
  // Measure before mutation only when collapsing (expanding measures once after unhide
  // to avoid a double forced synchronous reflow).
  const collapseH = !expanded && !wasHidden ? Math.min(node.getBoundingClientRect().height, innerHeight) : 0;

  node.hidden = false;
  node.inert = !expanded;
  let animations = [];
  const entry = {
    transformOrigin: savedOrigin,
    willChange: savedWillChange,
    cancel() {
      for (const a of animations) a.cancel();
      animations = [];
      for (const s of siblings) s.style.willChange = '';
      active.delete(entry);
    },
    finish() {
      if (menus.get(node) !== entry) return;
      entry.cancel();
      menus.delete(node);
      node.hidden = !expanded;
      node.inert = !expanded;
      node.style.transformOrigin = savedOrigin;
      node.style.willChange = savedWillChange;
    },
  };
  menus.set(node, entry);

  node.style.transformOrigin = 'top center';
  node.style.willChange = 'opacity, transform, clip-path';
  const remaining = old ? Math.max(0.25, Math.min(1, Math.abs((expanded ? 1 : 0) - startOpacity))) : 1;
  const duration = (expanded ? 260 : 195) * remaining * getMotionSpeed();
  const easing = expanded ? MOTION.stateEase : MOTION.exitEase;
  const frames = expanded
    ? [
        { opacity: startOpacity, transform: startTransform, clipPath: 'inset(0 0 100% 0)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0)', clipPath: 'inset(0 0 0 0)' },
      ]
    : [
        { opacity: startOpacity, transform: startTransform, clipPath: 'inset(0 0 0 0)' },
        { opacity: 0, transform: 'translate3d(0, -6px, 0)', clipPath: 'inset(0 0 100% 0)' },
      ];
  const mainAnim = node.animate(frames, { duration, easing, fill: 'both' });
  mainAnim.id = 'navigation-disclosure';
  animations.push(mainAnim);

  if (siblings.length) {
    let shift = 0;
    if (expanded) {
      if (refSib) {
        const prevSib = node.previousElementSibling;
        const delta = prevSib
          ? refSib.getBoundingClientRect().top - prevSib.getBoundingClientRect().bottom
          : node.getBoundingClientRect().height;
        shift = Math.min(Math.max(0, delta), innerHeight);
      }
    } else {
      shift = collapseH;
    }
    if (shift > 1) {
      const sibFrames = expanded
        ? [{ transform: `translate3d(0, ${-shift}px, 0)` }, { transform: 'translate3d(0, 0, 0)' }]
        : [{ transform: 'translate3d(0, 0, 0)' }, { transform: `translate3d(0, ${-shift}px, 0)` }];
      for (const s of siblings) {
        if (!s.animate) continue;
        s.style.willChange = 'transform';
        animations.push(s.animate(sibFrames, { duration, easing, fill: 'both' }));
      }
    }
  }

  active.add(entry);
  mainAnim.onfinish = () => entry.finish();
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
  function show(render, { enter = true, operation = false, regions = () => host.children } = {}) {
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
      // Zero-displacement 180ms nonlinear region fade: keeps interactive controls
      // pixel-fixed from frame 0 while staggered regions settle cleanly.
      const speed = getMotionSpeed();
      const duration = 180 * speed;
      entry.items = [...regions()].filter(node => host.contains(node) && !node.hidden).map((node, index) => {
        const willChange = node.style.willChange;
        node.style.willChange = 'opacity';
        const animation = node.animate([{ opacity: 0.82 }, { opacity: 1 }], {
          duration,
          delay: Math.min(index, 2) * 20 * speed,
          easing: MOTION.exitEase,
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
