import { getMotionSpeed } from './motionPreferences.js';
import { HLSpring } from './spring.js';

// Existing product preference is authoritative; OS motion does not override it.
export const motionAllowed = () => !document.documentElement.classList.contains('reduce-motion')
  && document.documentElement.classList.contains('spring-motion');
const disclosures = new WeakMap();
const running = new Set();
const surfaces = new WeakMap();
let lastPress = null;
const detailsStates = new WeakMap();
const feedbackStates = new WeakMap();
const controls = 'button, [role="button"], [role="tab"], [role^="menuitem"], .act-btn, .nav-item, .nav-subitem, summary, a.home-tool-card, input[type="checkbox"], input[type="radio"]';
export function finishExpressiveMotion() { for (const entry of [...running]) entry.stop(); }

const LINEAR_SPRING_ENTER =
  'linear(0.0000, 0.0279 4.2%, 0.0951 8.3%, 0.1828 12.5%, 0.2786 16.7%, 0.3743 20.8%, 0.4651 25.0%, 0.5482 29.2%, 0.6223 33.3%, 0.6871 37.5%, 0.7429 41.7%, 0.7902 45.8%, 0.8300 50.0%, 0.8631 54.2%, 0.8904 58.3%, 0.9127 62.5%, 0.9309 66.7%, 0.9455 70.8%, 0.9573 75.0%, 0.9667 79.2%, 0.9742 83.3%, 0.9801 87.5%, 0.9847 91.7%, 0.9883 95.8%, 1.0000)';
const LINEAR_SPRING_SNAPPY =
  'linear(0.0000, 0.0312 4.5%, 0.1055 9.1%, 0.2015 13.6%, 0.3049 18.2%, 0.4069 22.7%, 0.5022 27.3%, 0.5879 31.8%, 0.6631 36.4%, 0.7275 40.9%, 0.7818 45.5%, 0.8269 50.0%, 0.8640 54.5%, 0.8940 59.1%, 0.9181 63.6%, 0.9373 68.2%, 0.9524 72.7%, 0.9642 77.3%, 0.9733 81.8%, 0.9803 86.4%, 0.9857 90.9%, 0.9897 95.5%, 1.0000)';
const SUPPORTS_CSS_LINEAR = typeof CSS !== 'undefined' && typeof CSS.supports === 'function'
  && CSS.supports('animation-timing-function', 'linear(0, 1)');

export const MOTION = Object.freeze({
  enter: 280, exit: 175, disclosure: 245,
  enterEase: SUPPORTS_CSS_LINEAR ? LINEAR_SPRING_ENTER : 'cubic-bezier(.22, 1, .36, 1)',
  exitEase: 'cubic-bezier(.2, 0, 0, 1)',
  stateEase: SUPPORTS_CSS_LINEAR ? LINEAR_SPRING_SNAPPY : 'cubic-bezier(.22, 1, .36, 1)',
});

const POPOVER_SELECTOR = '.env-panel, .lang-menu, .family-overflow-menu, .tcm-menu, .io-coding-more-menu, .target-menu, .fam-pick-menu, .topbar-actions, [role="menu"]';

/** Local status changes keep their content readable while settling. */
export function animateFeedback(node) {
  const old = feedbackStates.get(node);
  const css = old ? getComputedStyle(node) : null;
  const from = css ? { opacity: css.opacity, transform: css.transform } : { opacity: .55, transform: 'translate3d(0, 4px, 0)' };
  old?.stop();
  let animation;
  const entry = { stop() {
    animation?.cancel(); running.delete(entry);
    if (feedbackStates.get(node) === entry) feedbackStates.delete(node);
  } };
  if (!motionAllowed() || !node.isConnected || !node.animate) return () => {};
  feedbackStates.set(node, entry); running.add(entry);
  animation = node.animate([from, { opacity: 1, transform: 'translate3d(0, 0, 0)' }],
    { duration: 170 * getMotionSpeed(), easing: MOTION.stateEase });
  animation.id = 'control-feedback'; animation.onfinish = () => entry.stop();
  return () => entry.stop();
}

/** Only the visible part of a long disclosure travels; offscreen content does
 * not spend most of the timeline moving before the user sees any response. */
export function disclosureTravel(node, height) {
  const top = Math.max(0, node.getBoundingClientRect().top);
  const bottom = Math.min(innerHeight, node.parentElement?.getBoundingClientRect().bottom ?? innerHeight);
  return Math.min(height, Math.max(80, bottom - top));
}

const siblingOffsets = new WeakMap();
function shiftSibling(node, owner, offset) {
  let state = siblingOffsets.get(node);
  if (!state) siblingOffsets.set(node, state = { base: node.style.translate, offsets: new Map() });
  if (offset == null) state.offsets.delete(owner); else state.offsets.set(owner, offset);
  if (!state.offsets.size) { node.style.translate = state.base; siblingOffsets.delete(node); return; }
  node.style.translate = `0 ${[...state.offsets.values()].reduce((a, b) => a + b, 0).toFixed(2)}px`;
}

/** One progress spring owns height and opacity so outer container backgrounds expand/collapse smoothly with zero flash. */
export function setDisclosure(node, expanded, { immediate = false } = {}) {
  let entry = disclosures.get(node);
  const continued = Boolean(entry);
  if (immediate || !motionAllowed() || document.hidden || !node.isConnected || (!entry && node.hidden === !expanded)) {
    if (entry) { entry.expanded = expanded; entry.stop(); }
    else { node.hidden = !expanded; node.inert = !expanded; }
    return;
  }
  if (!entry) {
    const model = {};
    const saved = {
      opacity: node.style.opacity,
      clipPath: node.style.clipPath,
      height: node.style.height,
      overflow: node.style.overflow,
      paddingTop: node.style.paddingTop,
      paddingBottom: node.style.paddingBottom,
      marginTop: node.style.marginTop,
      marginBottom: node.style.marginBottom,
      willChange: node.style.willChange,
    };
    node.hidden = false;
    const cs = getComputedStyle(node);
    const alpha = Number(cs.opacity) || 1;
    const padTop = parseFloat(cs.paddingTop) || 0;
    const padBot = parseFloat(cs.paddingBottom) || 0;
    const marTop = parseFloat(cs.marginTop) || 0;
    const marBot = parseFloat(cs.marginBottom) || 0;
    const fullHeight = node.getBoundingClientRect().height;
    node.style.overflow = 'hidden';
    node.style.willChange = 'height, opacity';
    entry = {
      model,
      paint({ opacity }) {
        const progress = Math.max(0, Math.min(1, opacity));
        node.style.height = `${(fullHeight * progress).toFixed(2)}px`;
        node.style.paddingTop = `${(padTop * progress).toFixed(2)}px`;
        node.style.paddingBottom = `${(padBot * progress).toFixed(2)}px`;
        node.style.marginTop = `${(marTop * progress).toFixed(2)}px`;
        node.style.marginBottom = `${(marBot * progress).toFixed(2)}px`;
        node.style.opacity = String(alpha * (.25 + .75 * progress));
      },
      stop() {
        HLSpring.forget(model);
        disclosures.delete(node); running.delete(entry);
        node.hidden = !entry.expanded; node.inert = !entry.expanded;
        Object.assign(node.style, saved);
      },
    };
    disclosures.set(node, entry); running.add(entry);
  }
  entry.expanded = expanded;
  node.inert = !expanded;
  HLSpring.to(entry.model, { opacity: expanded ? 1 : 0 }, {
    preset: 'dur200', from: continued ? undefined : { opacity: expanded ? 0 : 1 }, paint: entry.paint, onRest: entry.stop,
  });
}

const REST = { x: 0, y: 0, scale: 1, opacity: 1 };

function surfaceState(node, { anchor, geometry, flatBase = false } = {}) {
  let s = surfaces.get(node);
  if (s) return s;
  node.setAttribute('data-m3-surface', '');
  const saved = Object.fromEntries(['transform', 'opacity', 'transformOrigin', 'willChange', 'pointerEvents']
    .map(key => [key, node.style[key]]));
  // A surface with CSS-owned origin and a known opaque/resting pose can avoid
  // measuring the newly inserted content on its opening critical path.
  const css = flatBase ? null : getComputedStyle(node);
  const alpha = css ? Number(css.opacity) : 1;
  const baseTransform = css && css.transform !== 'none' ? css.transform : '';
  const inert = node.inert;
  if (anchor?.isConnected && geometry !== false) {
    const r = node.getBoundingClientRect(), a = anchor.getBoundingClientRect();
    const p = lastPress && performance.now() - lastPress.time < 650 && anchor.contains(lastPress.target)
      ? lastPress : { x: a.left + a.width / 2, y: a.top + a.height / 2 };
    // An anchor outside the surface uses its nearest corner/edge, not the center.
    const clamp = (v, max) => Math.max(0, Math.min(max, v));
    node.style.transformOrigin = `${clamp(p.x - r.left, r.width)}px ${clamp(p.y - r.top, r.height)}px`;
  }
  s = {
    saved, inert, complete: null, entering: true,
    paint({ x, y, scale, opacity }) {
      if (geometry !== false) node.style.transform = `${baseTransform} translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${scale.toFixed(4)})`;
      node.style.opacity = (alpha * Math.max(0, Math.min(1, opacity))).toFixed(4);
    },
    stop() {
      if (surfaces.get(node) !== s) return;
      surfaces.delete(node); running.delete(s);
      Object.assign(node.style, saved);
      node.inert = inert;
      HLSpring.forget(node);
      s.complete?.();
    },
  };
  node.style.willChange = geometry === false ? 'opacity' : 'transform, opacity';
  surfaces.set(node, s); running.add(s);
  return s;
}

/** One spring retains position and velocity through repeated intents. */
function surfaceMotion(node, entering, distance, complete, options) {
  const { duration, scale, axis = 'y', anchor, velocity, fade = true, flatBase, geometry = distance !== 0 || scale != null } = options;
  const continuing = surfaces.has(node);
  const isPopover = node.matches?.(POPOVER_SELECTOR);
  const edge = { ...REST, [axis]: distance, scale: scale ?? (anchor ? 0.88 : isPopover ? 0.95 : 1), opacity: fade ? 0 : 1 };
  const s = surfaceState(node, { anchor, geometry, flatBase });
  s.complete = complete; s.entering = entering;
  node.inert = entering ? s.inert : true;
  node.style.pointerEvents = entering ? s.saved.pointerEvents : 'none';
  if (!motionAllowed() || document.hidden || !node.isConnected || typeof requestAnimationFrame !== 'function') { s.stop(); return; }
  const cadence = duration ?? (entering ? 230 : 165);
  HLSpring.to(node, entering ? REST : edge, {
    stiffness: (6.2 / (cadence / 1000)) ** 2,
    dampingRatio: entering && geometry ? 0.83 : 1,
    from: continuing ? undefined : entering ? edge : REST,
    velocity, paint: s.paint, onRest: s.stop,
  });
}

export function enterSurface(node, distance = 8, options = {}) { surfaceMotion(node, true, distance, options.onRest, options); }
export function exitSurface(node, complete, distance = 4, options = {}) { surfaceMotion(node, false, distance, complete, options); }

/** Pointer claim freezes the presented spring frame and hands it to direct input. */
export function holdSurface(node, options) {
  const s = surfaceState(node, options);
  s.entering = true; s.complete = null;
  HLSpring.stop(node);
  return HLSpring.getState(node);
}

export function placeSurface(node, values, options) {
  const s = surfaceState(node, options);
  HLSpring.set(node, values, s.paint);
}

export function finishSurface(node) { surfaces.get(node)?.stop(); }

/** Native details retain their own DOM and summary while smoothly animating outer height with zero background flash. */
export function setDetailsExpanded(node, expanded) {
  const summary = node.querySelector(':scope > summary');
  if (!summary) return;
  let entry = detailsStates.get(node);
  const continued = Boolean(entry);
  summary.setAttribute('aria-expanded', String(expanded));
  if (!motionAllowed() || document.hidden || !node.isConnected || (!entry && node.open === expanded)) {
    if (entry) { entry.expanded = expanded; entry.stop(); } else node.open = expanded;
    return;
  }
  if (!entry) {
    const savedNode = { height: node.style.height, overflow: node.style.overflow, willChange: node.style.willChange };
    node.open = false;
    const closedHeight = node.getBoundingClientRect().height;
    node.open = true;
    const openHeight = node.getBoundingClientRect().height;
    const children = [...node.children].filter(child => child !== summary).map(el => ({ el, inert: el.inert,
      opacity: el.style.opacity, alpha: Number(getComputedStyle(el).opacity) || 1 }));
    node.style.overflow = 'hidden';
    node.style.willChange = 'height';
    entry = {
      children, model: {},
      paint({ opacity }) {
        const p = Math.max(0, Math.min(1, opacity));
        if (openHeight > closedHeight + 0.5) {
          node.style.height = `${(closedHeight + (openHeight - closedHeight) * p).toFixed(2)}px`;
        }
        for (const child of children) child.el.style.opacity = String(child.alpha * (.25 + .75 * p));
      },
      stop() {
        HLSpring.forget(entry.model);
        detailsStates.delete(node); running.delete(entry);
        Object.assign(node.style, savedNode);
        node.open = entry.expanded;
        for (const child of children) { child.el.inert = child.inert; child.el.style.opacity = child.opacity; }
      },
    };
    detailsStates.set(node, entry); running.add(entry);
  }
  entry.expanded = expanded;
  if (!expanded && node.contains(document.activeElement) && !summary.contains(document.activeElement)) summary.focus();
  for (const child of entry.children) child.el.inert = !expanded || child.inert;
  HLSpring.to(entry.model, { opacity: expanded ? 1 : 0 }, {
    preset: 'dur150', from: continued ? undefined : { opacity: expanded ? 0 : 1 }, paint: entry.paint, onRest: entry.stop,
  });
}

let installed = false;
export function initExpressiveMotion() {
  if (installed) return;
  installed = true;
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button > 0) return;
    const summary = event.target.closest?.('summary');
    const details = summary?.parentElement;
    if (details?.tagName !== 'DETAILS' || details.matches('.io-tools-more, [data-motion="native"]')
      || event.target.closest('a, button, input, select, textarea, label') || details.closest('.cm-editor')) return;
    event.preventDefault();
    setDetailsExpanded(details, !(detailsStates.get(details)?.expanded ?? details.open));
  });
  const pressed = new Map();
  const switchAnims = new WeakMap();
  const eligible = target => {
    const sw = target?.closest?.('.switch, .nv-switch');
    const node = sw?.querySelector?.('input[type="checkbox"]')
      || target?.closest?.(controls)
      || target?.closest?.('label')?.control;
    return node && !node.closest('[inert]') && !node.disabled && !node.matches(':disabled') && node.getAttribute('aria-disabled') !== 'true' ? node : null;
  };
  const clear = key => {
    const entry = pressed.get(key);
    if (entry) {
      pressed.delete(key);
      if (![...pressed.values()].some(item => item.node === entry.node)) entry.node.removeAttribute('data-m3-pressed');
    }
  };
  const clearAll = () => { for (const key of [...pressed.keys()]) clear(key); };
  document.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    lastPress = { x: event.clientX, y: event.clientY, time: performance.now(), target: event.target };
    const node = eligible(event.target); if (!node) return;
    const scope = event.target?.closest?.('.switch, .nv-switch') || event.target?.closest?.('label') || node;
    clear(event.pointerId); pressed.set(event.pointerId, { node, scope }); node.setAttribute('data-m3-pressed', 'true');
  }, true);
  for (const name of ['pointerup', 'pointercancel']) document.addEventListener(name, event => clear(event.pointerId), true);
  document.addEventListener('pointerout', event => {
    const entry = pressed.get(event.pointerId);
    if (entry && !entry.scope.contains(event.relatedTarget)) clear(event.pointerId);
  }, true);
  // Mid-flight liquid droplet stretch on every switch toggle (even quick taps, label clicks, or Spacebar).
  document.addEventListener('change', event => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || input.type !== 'checkbox' || input.disabled) return;
    const sw = input.closest('.switch, .nv-switch');
    const knob = sw?.querySelector('.knob, .nv-switch-knob');
    if (!knob || typeof knob.animate !== 'function') return;
    const prev = switchAnims.get(knob);
    if (prev) { try { prev.cancel(); } catch { /* ignore */ } switchAnims.delete(knob); }
    if (!motionAllowed()) return;
    const restW = 18;
    const curW = Math.max(restW, Math.min(24, knob.getBoundingClientRect().width || restW));
    const peakW = 23.5;
    const anim = knob.animate([
      { width: `${curW.toFixed(2)}px`, offset: 0 },
      { width: `${peakW}px`, offset: 0.28 },
      { width: `${restW}px`, offset: 1 },
    ], {
      duration: Math.round(280 * getMotionSpeed()),
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    });
    switchAnims.set(knob, anim);
    const entry = { stop() { try { anim.cancel(); } catch { /* ignore */ } running.delete(entry); if (switchAnims.get(knob) === anim) switchAnims.delete(knob); } };
    running.add(entry);
    anim.onfinish = anim.oncancel = () => {
      running.delete(entry);
      if (switchAnims.get(knob) === anim) switchAnims.delete(knob);
    };
  }, true);
  document.addEventListener('keydown', event => {
    lastPress = null;
    if (event.repeat || event.isComposing || ![' ', 'Enter'].includes(event.key) || !event.target.matches?.(controls)) return;
    const node = eligible(event.target); if (node) { pressed.set('keyboard', { node, scope: node }); node.setAttribute('data-m3-pressed', 'true'); }
  }, true);
  document.addEventListener('keyup', () => clear('keyboard'), true);
  document.addEventListener('focusout', () => clear('keyboard'), true);
  window.addEventListener('blur', clearAll);
  window.addEventListener('pagehide', clearAll);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clearAll(); finishExpressiveMotion(); } });
  new MutationObserver(() => {
    if (!motionAllowed()) finishExpressiveMotion();
    for (const [key, entry] of pressed) if (!entry.node.isConnected || entry.node.disabled) clear(key);
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
}
