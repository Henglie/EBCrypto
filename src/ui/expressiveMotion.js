import { getMotionSpeed } from './motionPreferences.js';

// Existing product preference is authoritative; OS motion does not override it.
export const motionAllowed = () => !document.documentElement.classList.contains('reduce-motion')
  && document.documentElement.classList.contains('spring-motion');
const disclosures = new WeakMap();
const running = new Set();
const surfaces = new WeakMap();
const surfaceDefaults = new WeakMap();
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

const POPOVER_SELECTOR = '.env-panel, .lang-menu, .family-overflow-menu, .tcm-menu, .io-coding-more-menu, .mt575-menu, .fam-pick-menu, .topbar-actions, [role="menu"]';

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

/** Pure GPU compositor disclosure with clip-path + FLIP sibling glide (zero per-frame height reflow).
 * A new intent samples the current frame before cancelling the previous one. */
export function setDisclosure(node, expanded) {
  const old = disclosures.get(node);
  const wasHidden = node.hidden;
  const css = old || !expanded ? getComputedStyle(node) : null;
  const parsedOpacity = css ? Number.parseFloat(css.opacity) : NaN;
  const startOpacity = old ? (Number.isFinite(parsedOpacity) ? parsedOpacity : (expanded ? 0 : 1))
    : (expanded ? 0 : 1);
  const startTransform = old && css?.transform && css.transform !== 'none'
    ? css.transform
    : (expanded ? 'translate3d(0, -8px, 0)' : 'translate3d(0, 0, 0)');
  const savedOrigin = old?.transformOrigin ?? node.style.transformOrigin;
  const savedWillChange = old?.willChange ?? node.style.willChange;
  old?.cancel();

  const siblings = [];
  if (node.parentElement && !old) {
    let sib = node.nextElementSibling;
    while (sib && siblings.length < 12) {
      if (!sib.hidden) siblings.push(sib);
      sib = sib.nextElementSibling;
    }
  }
  const refSib = siblings[0] || null;
  const beforeTop = refSib ? refSib.getBoundingClientRect().top : 0;
  const prevHeight = !expanded && !wasHidden ? Math.min(node.getBoundingClientRect().height, innerHeight) : 0;

  node.hidden = false;
  node.removeAttribute('inert');

  let animations = [], done = false;
  const finish = () => {
    if (done) return;
    done = true;
    for (const a of animations) a.cancel();
    animations = [];
    node.hidden = !expanded;
    node.style.transformOrigin = savedOrigin;
    node.style.willChange = savedWillChange;
    for (const s of siblings) s.style.willChange = '';
    if (disclosures.get(node) === entry) disclosures.delete(node);
    running.delete(entry);
    node.removeAttribute('inert');
  };
  const entry = {
    transformOrigin: savedOrigin,
    willChange: savedWillChange,
    cancel() {
      if (done) return;
      done = true;
      for (const a of animations) a.cancel();
      animations = [];
      for (const s of siblings) s.style.willChange = '';
      running.delete(entry);
      if (disclosures.get(node) === entry) disclosures.delete(node);
    },
    stop: finish,
  };
  if (!motionAllowed() || !node.animate || !node.isConnected) { finish(); return; }
  if (!expanded) node.setAttribute('inert', '');
  node.style.transformOrigin = 'top center';
  node.style.willChange = 'opacity, transform, clip-path';
  const remaining = old ? Math.max(0.25, Math.min(1, Math.abs((expanded ? 1 : 0) - startOpacity))) : 1;
  const duration = (expanded ? MOTION.disclosure : MOTION.exit) * remaining * getMotionSpeed();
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
  animations.push(mainAnim);

  if (siblings.length) {
    const shift = expanded
      ? (refSib ? Math.min(Math.max(0, refSib.getBoundingClientRect().top - beforeTop), innerHeight) : 0)
      : prevHeight;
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

  disclosures.set(node, entry); running.add(entry);
  mainAnim.onfinish = finish;
  mainAnim.oncancel = () => { running.delete(entry); };
}

function surfaceTransform(distance, scale, axis = 'y') {
  const hasMove = Number(distance) !== 0;
  const hasScale = scale != null && Math.abs(scale - 1) > 1e-4;
  if (!hasMove && !hasScale) return 'none';
  const move = hasMove ? (axis === 'x' ? `translate3d(${distance}px, 0, 0)` : `translate3d(0, ${distance}px, 0)`) : '';
  return `${move}${hasMove && hasScale ? ' ' : ''}${hasScale ? `scale(${scale})` : ''}`;
}

/** One owner per surface. Retarget from the presented frame before cancelling.
 * Only the latest intent may complete; closing surfaces stop accepting input now. */
function surfaceMotion(node, entering, distance, complete, duration, scale, axis = 'y') {
  node.setAttribute('data-m3-surface', '');
  const old = surfaces.get(node);
  const isPopover = node.matches?.(POPOVER_SELECTOR);
  const resolvedScale = scale != null ? scale : (isPopover ? 0.96 : 1);
  const resolvedDuration = duration ?? (isPopover ? (entering ? 230 : 155) : (entering ? MOTION.enter : MOTION.exit));
  const edgeTransform = surfaceTransform(distance, resolvedScale, axis);
  const css = old || !entering ? getComputedStyle(node) : null;
  const from = css ? { opacity: css.opacity, transform: css.transform }
    : { opacity: 0, transform: edgeTransform };
  const saved = surfaceDefaults.get(node) || {
    inert: node.inert,
    pointerEvents: node.style.pointerEvents,
    willChange: node.style.willChange,
  };
  surfaceDefaults.set(node, saved);
  old?.cancel();
  if (entering) { node.inert = saved.inert; node.style.pointerEvents = saved.pointerEvents; }
  else { node.inert = true; node.style.pointerEvents = 'none'; }
  let animation = null, done = false;
  const entry = {
    saved,
    cancel() {
      if (done) return;
      done = true; animation?.cancel(); running.delete(entry);
      if (surfaces.get(node) === entry) {
        surfaces.delete(node);
        node.style.willChange = saved.willChange;
      }
    },
    stop() {
      if (done) return;
      entry.cancel();
      if (entering) { node.inert = saved.inert; node.style.pointerEvents = saved.pointerEvents; }
      complete?.();
    },
  };
  surfaces.set(node, entry);
  if (!motionAllowed() || !node.animate || !node.isConnected) { entry.stop(); return; }
  node.style.willChange = 'opacity, transform';
  // Rapid reversal travels only the remaining distance, without another full wait.
  const remaining = old ? Math.max(.2, Math.min(1, Math.abs((entering ? 1 : 0) - Number(from.opacity)))) : 1;
  animation = node.animate([from, { opacity: entering ? 1 : 0,
    transform: entering ? 'none' : edgeTransform }],
  { duration: resolvedDuration * remaining * getMotionSpeed(),
    easing: entering ? MOTION.enterEase : MOTION.exitEase, fill: 'both' });
  running.add(entry);
  animation.onfinish = () => entry.stop();
  animation.oncancel = () => { running.delete(entry); };
}

/** Anchored surfaces glide smoothly; dialogs, drawers and popovers use Telegram GPU scale/slide. */
export function enterSurface(node, distance = 8, { duration, scale, axis = 'y' } = {}) { surfaceMotion(node, true, distance, null, duration, scale, axis); }
export function exitSurface(node, complete, distance = 4, { duration, scale, axis = 'y' } = {}) { surfaceMotion(node, false, distance, complete, duration, scale, axis); }

/** Native details stay native: pure GPU opacity + translate on body children, zero height reflow. */
export function setDetailsExpanded(node, expanded) {
  const summary = node.querySelector(':scope > summary');
  if (!summary) return;
  const old = detailsStates.get(node);
  const children = old?.children || [...node.children].filter(child => child !== summary)
    .map(child => ({ el: child, inert: child.inert, willChange: child.style.willChange }));
  const sampleCss = old && children[0]?.el ? getComputedStyle(children[0].el) : null;
  const sampleOpacity = sampleCss ? Number.parseFloat(sampleCss.opacity) : NaN;
  const startOpacity = old && Number.isFinite(sampleOpacity) ? sampleOpacity : (expanded ? 0 : 1);
  const startTransform = old && sampleCss?.transform && sampleCss.transform !== 'none'
    ? sampleCss.transform
    : (expanded ? 'translate3d(0, -6px, 0)' : 'translate3d(0, 0, 0)');
  old?.cancel();
  node.open = true;
  for (const item of children) item.el.inert = expanded ? item.inert : true;
  summary.setAttribute('aria-expanded', String(expanded));
  const animations = [];
  let done = false;
  const entry = { expanded, children,
    cancel() {
      if (done) return;
      done = true;
      for (const a of animations) a.cancel();
      running.delete(entry);
      if (detailsStates.get(node) === entry) detailsStates.delete(node);
    },
    stop() {
      if (done) return;
      entry.cancel();
      node.open = expanded;
      for (const item of children) {
        item.el.inert = item.inert;
        item.el.style.willChange = item.willChange;
      }
    },
  };
  detailsStates.set(node, entry);
  if (!motionAllowed() || !node.animate || !node.isConnected || !children.length) { entry.stop(); return; }
  const remaining = old ? Math.max(0.2, Math.min(1, Math.abs((expanded ? 1 : 0) - startOpacity))) : 1;
  const frames = [
    { opacity: startOpacity, transform: startTransform },
    { opacity: expanded ? 1 : 0, transform: expanded ? 'translate3d(0, 0, 0)' : 'translate3d(0, -5px, 0)' },
  ];
  const timing = {
    duration: (expanded ? MOTION.disclosure : MOTION.exit) * remaining * getMotionSpeed(),
    easing: expanded ? MOTION.stateEase : MOTION.exitEase,
    fill: 'both',
  };
  for (const item of children) {
    if (!item.el.animate) continue;
    item.el.style.willChange = 'opacity, transform';
    animations.push(item.el.animate(frames, timing));
  }
  if (!animations.length) { entry.stop(); return; }
  running.add(entry);
  animations[animations.length - 1].onfinish = () => entry.stop();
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
      || event.target.closest('a, button, input, select, textarea') || details.closest('.cm-editor')) return;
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
