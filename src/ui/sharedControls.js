import { HLSpring } from "./spring.js";
import { icon } from "./icons.js";

const SEGMENTS = ".dir-seg, .uv-tabs, .qc-tabs, .ds-tabs, .ds-depth-row, .io-coding-seg, .uv-ids-subtabs, .imgops-tabs, .stegsolve-tabs, .sspage-tabs, .sspage-gallery-tabs, .audit-tabs, .gm-tabs, .gm-subtabs, .gmp-subtabs, .ci-assist-tabs, .nv-side-tabs, .nv-mobile-tabs, .ctd-block-tabs, .target-mode";
const instances = new WeakMap();
const positions = new Map();
let activeCount = 0;
let pendingFocus = null;
let initialized = false;
const pending = new Map();
let syncFrame = 0;
const microPending = new Map();
let microScheduled = false;

// Selection can rebuild a workbench or resize content above its controls. Keep
// the activated rail at the same viewport Y instead of merely preserving scrollTop.
let selectionAnchor = null;
function anchorSelection(event) {
  const button = event.target?.closest?.('button');
  const root = button?.parentElement;
  if (!root?.matches(SEGMENTS) || button.disabled || button.dataset.controlKind === 'momentary' || button.dataset.controlKind === 'action' || button.hasAttribute('data-family-more') || button.hasAttribute('data-menu-button')) return;
  selectionAnchor?.stop();
  const key = root.dataset.segmentKey || root.id || instances.get(root)?.key;
  const y = root.getBoundingClientRect().top;
  const reserve = node => node?.classList?.contains('fam-seg') ? node.closest('.op-config')?.querySelector('.op-head') : null;
  const head = reserve(root);
  const headHeight = head ? head.getBoundingClientRect().height : 0;
  let frame = 0, stopped = false, dirty = true;
  const end = performance.now() + 900;
  const changes = new MutationObserver(() => { dirty = true; });
  changes.observe(document.querySelector('.workspace') || document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden', 'style'] });
  const stop = () => {
    stopped = true; cancelAnimationFrame(frame);
    changes.disconnect();
    document.removeEventListener('wheel', stop, true);
    document.removeEventListener('pointerdown', stop, true);
    document.removeEventListener('keydown', stop, true);
    if (selectionAnchor?.stop === stop) selectionAnchor = null;
  };
  selectionAnchor = { stop };
  function stabilize() {
    if (stopped) return;
    const current = root.isConnected ? root : key ? [...document.querySelectorAll(SEGMENTS)]
      .find(n => (n.dataset.segmentKey || n.id || instances.get(n)?.key) === key) : null;
    if (current && dirty) {
      dirty = false;
      const currentHead = reserve(current);
      // A shorter family description cannot be compensated by negative scroll.
      // Reserve the old header height for this in-place interaction instead.
      if (currentHead && currentHead.getBoundingClientRect().height < headHeight - .5) currentHead.style.minHeight = `${headHeight}px`;
      let delta = current.getBoundingClientRect().top - y;
      // Inner independently scrolling parameter columns must move before workspace.
      for (let p = current.parentElement; p && Math.abs(delta) > .5; p = p.parentElement) {
        if (!/(auto|scroll)/.test(getComputedStyle(p).overflowY)) continue;
        const before = p.scrollTop;
        p.scrollTop += delta;
        delta -= p.scrollTop - before;
      }
    }
    if (performance.now() < end) frame = requestAnimationFrame(stabilize);
    else stop();
  }
  // The first correction runs after synchronous event handlers, before paint.
  queueMicrotask(stabilize);
  document.addEventListener('wheel', stop, { capture: true, passive: true });
  document.addEventListener('pointerdown', stop, { capture: true, passive: true });
  document.addEventListener('keydown', stop, true);
}

// Analytical damped harmonic oscillator for WAAPI thumb glide:
// - Equal-width switches animate pure GPU-compositor `transform: translate3d(...)` only.
// - Unequal-width switches animate `transform: translate3d(...)` + `width` inside the thumb's
//   `contain: layout style paint` box (avoids border-radius squishing AND Chromium's non-uniform
//   `scaleX` compositor re-rasterization stall while keeping zero external layout reflow).
const THUMB_STIFFNESS = 1100;
const THUMB_DAMPING_RATIO = 0.96;
const THUMB_BASE_DURATION_MS = 195;
const THUMB_KEYFRAME_STEPS = 32;

function readMotionSpeed() {
  const s = Number(document.documentElement.dataset.motionSpeed);
  return s === 0.75 || s === 1.25 ? s : 1;
}

function evalThumbOscillator(x0, x1, v0, k, zeta, t) {
  const u0 = x0 - x1;
  if (Math.abs(u0) < 1e-6 && Math.abs(v0) < 1e-6) return { v: x1, vel: 0 };
  const w0 = Math.sqrt(k);
  let u, vel;
  if (zeta < 1 - 1e-6) {
    const gamma = zeta * w0;
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    const decay = Math.exp(-gamma * t);
    const cosd = Math.cos(wd * t);
    const sind = Math.sin(wd * t);
    const A = u0;
    const B = (v0 + gamma * u0) / wd;
    u = decay * (A * cosd + B * sind);
    vel = decay * ((B * wd - A * gamma) * cosd - (A * wd + B * gamma) * sind);
  } else {
    const decay = Math.exp(-w0 * t);
    const B = v0 + w0 * u0;
    u = decay * (u0 + B * t);
    vel = decay * (v0 - w0 * B * t);
  }
  return { v: x1 + u, vel };
}

function buildThumbKeyframes(x0, w0, vx0, vw0, x1, w1, speed) {
  const k = THUMB_STIFFNESS / (speed * speed);
  const durationMs = Math.round(THUMB_BASE_DURATION_MS * speed);
  const widthChanging = Math.abs(w1 - w0) >= 0.5 || Math.abs(vw0) > 2;
  const frames = new Array(THUMB_KEYFRAME_STEPS + 1);
  for (let i = 0; i <= THUMB_KEYFRAME_STEPS; i++) {
    const ratio = i / THUMB_KEYFRAME_STEPS;
    if (i === THUMB_KEYFRAME_STEPS) {
      frames[i] = widthChanging
        ? { transform: `translate3d(${x1.toFixed(2)}px, 0, 0)`, width: `${Math.max(0, w1).toFixed(2)}px` }
        : { transform: `translate3d(${x1.toFixed(2)}px, 0, 0)` };
    } else {
      const t = (durationMs * ratio) / 1000;
      const sxState = evalThumbOscillator(x0, x1, vx0, k, THUMB_DAMPING_RATIO, t);
      if (widthChanging) {
        const swState = evalThumbOscillator(w0, w1, vw0, k, THUMB_DAMPING_RATIO, t);
        frames[i] = {
          transform: `translate3d(${sxState.v.toFixed(2)}px, 0, 0)`,
          width: `${Math.max(1, swState.v).toFixed(2)}px`,
        };
      } else {
        frames[i] = { transform: `translate3d(${sxState.v.toFixed(2)}px, 0, 0)` };
      }
    }
  }
  return { frames, durationMs, k };
}

function scheduleSync(control, animate = false) {
  pending.set(control, pending.get(control) || animate);
  if (syncFrame) return;
  syncFrame = requestAnimationFrame(() => {
    syncFrame = 0;
    const batch = [...pending].filter(([ctrl]) => ctrl.root?.isConnected)
      .map(([ctrl, animated]) => [ctrl, animated, ctrl.measure()]);
    pending.clear();
    for (const [ctrl, animated, measured] of batch) ctrl.sync(animated, measured);
  });
}

// Same-frame microtask sync: eliminates the extra rAF hop between click/state
// change and HLSpring.to() so the thumb begins moving on the very next paint.
function scheduleMicroSync(control, animate = true) {
  microPending.set(control, microPending.get(control) || animate);
  if (microScheduled) return;
  microScheduled = true;
  queueMicrotask(() => {
    microScheduled = false;
    const entries = [...microPending].filter(([ctrl]) => ctrl.root?.isConnected);
    microPending.clear();
    const batch = entries.map(([ctrl, animated]) => {
      pending.delete(ctrl);
      return [ctrl, animated, ctrl.measure()];
    });
    for (const [ctrl, animated, measured] of batch) ctrl.sync(animated, measured);
  });
}

const resize = typeof ResizeObserver === "function" ? new ResizeObserver(entries => {
  for (const entry of entries) {
    const control = instances.get(entry.target);
    if (!control) continue;
    const w = Math.round(entry.contentRect?.width ?? 0);
    const h = Math.round(entry.contentRect?.height ?? 0);
    if (control._obsW === w && control._obsH === h && !control.initial && !control.thumb.hidden) continue;
    control._obsW = w;
    control._obsH = h;
    scheduleSync(control, false);
  }
}) : null;

// One range implementation for decode strength, image adjustments and StegSolve.
class RangeControl {
  constructor(input) {
    this.input = input;
    input.classList.add("m3-slider");
    input.setAttribute("data-cc-skip", "1");
    this.sync = this.sync.bind(this);
    input.addEventListener("input", this.sync);
    input.addEventListener("change", this.sync);
    // Keep programmatic changes (reset, frame count, zoom) visually in sync.
    const value = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
    try {
      Object.defineProperty(input, "value", {
        configurable: true,
        get() { return value.get.call(this); },
        set(next) { value.set.call(this, next); instances.get(this)?.sync(); },
      });
    } catch { /* Native input/change and reflected attributes still synchronize. */ }
    this.sync();
  }
  sync() {
    const input = this.input;
    const min = input.min === "" ? 0 : Number(input.min);
    const max = input.max === "" ? 100 : Number(input.max);
    const ratio = max > min ? (Number(input.value) - min) / (max - min) : 0;
    const value = `${Math.max(0, Math.min(1, ratio)) * 100}%`;
    if (input.style.getPropertyValue("--range-progress") !== value) input.style.setProperty("--range-progress", value);
  }
  dispose() {
    this.input.removeEventListener("input", this.sync);
    this.input.removeEventListener("change", this.sync);
    try { delete this.input.value; } catch { /* ignore */ }
  }
}

class SegmentedControl {
  constructor(root) {
    this.root = root;
    this.initial = true;
    // .gm-subtabs must use per-section data-segment-key (never a shared global key)
    // to prevent cross-section thumb teleportation when container widths differ.
    this.key = root.dataset.segmentKey || root.id ||
      (root.matches(".qc-tabs") ? "quickconv-tabs" : root.matches(".uv-tabs") ? "inspect-tabs" :
        root.matches(".ds-tabs") ? "decode-scope" : root.matches(".ds-depth-row") ? "decode-depth" :
        root.matches(".audit-tabs") ? "crypto-audit-tabs" :
        root.matches(".nv-side-tabs, .nv-mobile-tabs") ? "nv-inspector-tabs" :
        root.matches(".sspage-gallery-tabs") ? "sspage-gallery-tabs" :
        root.matches(".gm-tabs") ? "gm-hub-tabs" :
        root.matches(".gmp-subtabs") ? "gmp-subtabs" :
        root.matches(".ci-assist-tabs") ? "ci-assist-tabs" :
        root.matches(".ctd-block-tabs") ? "ctd-block-tabs" :
        root.matches(".target-mode") ? "target-mode" : "");
    root.classList.add("m3-segmented");
    root.setAttribute("data-cc-skip", "1");
    if (!root.hasAttribute("role")) root.setAttribute("role", "group");

    this.thumb = document.createElement("span");
    this.thumb.className = "m3-segment-thumb";
    this.thumb.setAttribute("aria-hidden", "true");
    this.thumb.setAttribute("data-cc-skip", "1");
    this.thumb.setAttribute("data-continuous-corners", "off");
    this.thumb.style.contain = "layout style paint";
    this.thumb.style.transformOrigin = "0 0";
    this._anim = null;
    this._animMeta = null;
    this._state = { x: 0, width: 0, vx: 0, vw: 0 };
    root.append(this.thumb);

    this._pressedBtn = null;
    this._onPointerDown = event => {
      if (event.button !== 0) return;
      const btn = event.target?.closest?.("button");
      if (!btn || btn.parentElement !== this.root || btn.disabled) return;
      if (this._pressedBtn && this._pressedBtn !== btn) this._pressedBtn.removeAttribute("data-seg-pressed");
      this._pressedBtn = btn;
      btn.setAttribute("data-seg-pressed", "true");
    };
    this._clearPressed = () => {
      if (this._pressedBtn) {
        this._pressedBtn.removeAttribute("data-seg-pressed");
        this._pressedBtn = null;
      }
    };
    this._onPointerLeave = event => {
      if (!this._pressedBtn) return;
      if (event.target === this.root || !this._pressedBtn.contains(event.relatedTarget)) this._clearPressed();
    };
    this._onClick = () => {
      this._clearPressed();
      scheduleMicroSync(this, true);
    };
    this._onKeydown = event => this.keydown(event);
    this._onOverflowSelect = () => { pendingFocus = this.key || null; };

    root.addEventListener("pointerdown", this._onPointerDown);
    root.addEventListener("pointerup", this._clearPressed);
    root.addEventListener("pointercancel", this._clearPressed);
    root.addEventListener("pointerleave", this._onPointerLeave);
    root.addEventListener("click", this._onClick);
    root.addEventListener("keydown", this._onKeydown);
    root.addEventListener("family-overflow-select", this._onOverflowSelect);
    resize?.observe(root);
    scheduleMicroSync(this, false);
  }
  buttons() { return Array.from(this.root.children).filter(node => node.tagName === "BUTTON" && !node.hidden && node.dataset.controlKind !== "momentary" && node.dataset.controlKind !== "action" && node.getAttribute("aria-hidden") !== "true"); }
  measure() {
    const buttons = this.buttons();
    const selected = buttons.find(button => button.classList.contains("on") || button.classList.contains("active") || button.classList.contains("is-active")) ||
      buttons.find(button => button.getAttribute("aria-selected") === "true") ||
      buttons.find(button => button.getAttribute("aria-pressed") === "true");
    return { buttons, selected, x: selected?.offsetLeft, width: selected?.offsetWidth, top: selected?.offsetTop, height: selected?.offsetHeight };
  }
  getLiveState() {
    if (this._anim && this._animMeta) {
      const meta = this._animMeta;
      const rawMs = typeof this._anim.currentTime === "number"
        ? this._anim.currentTime
        : Math.max(0, performance.now() - meta.startT);
      const t = Math.max(0, Math.min(meta.durationMs, rawMs)) / 1000;
      const sx = evalThumbOscillator(meta.x0, meta.x1, meta.vx0, meta.k, THUMB_DAMPING_RATIO, t);
      const sw = evalThumbOscillator(meta.w0, meta.w1, meta.vw0, meta.k, THUMB_DAMPING_RATIO, t);
      return { x: sx.v, width: Math.max(0, sw.v), vx: sx.vel, vw: sw.vel };
    }
    return { ...this._state };
  }
  cancelAnim(keepExternal = false) {
    if (this._anim) {
      const anim = this._anim;
      this._anim = null;
      this._animMeta = null;
      anim.onfinish = null;
      anim.oncancel = null;
      try { anim.cancel(); } catch { /* ignore */ }
    }
    if (!keepExternal) HLSpring.endExternal?.(this);
    this.moving = false;
  }
  snapThumb(x, width) {
    this.cancelAnim();
    this.thumb.style.willChange = "";
    this._state = { x, width, vx: 0, vw: 0 };
    HLSpring.set(this.thumb, { x, width });
  }
  glideThumb(x0, w0, vx0, vw0, x1, w1) {
    if (typeof this.thumb.animate !== "function") {
      this.snapThumb(x1, w1);
      this.savePosition({ x: x1, width: w1, vx: 0, vw: 0 });
      return;
    }
    HLSpring.beginExternal?.(this);
    this.cancelAnim(true);
    const speed = readMotionSpeed();
    const { frames, durationMs, k } = buildThumbKeyframes(x0, w0, vx0, vw0, x1, w1, speed);
    // Set final resting width & transform once (zero external layout reflow).
    HLSpring.set(this.thumb, { x: x1, width: w1 });
    this.thumb.style.willChange = "transform";
    this._state = { x: x1, width: w1, vx: 0, vw: 0 };
    const anim = this.thumb.animate(frames, { duration: durationMs, easing: "linear", fill: "both" });
    this._anim = anim;
    this._animMeta = { x0, w0, vx0, vw0, x1, w1, k, durationMs, startT: performance.now() };
    this.moving = true;
    this.savePosition({ x: x1, width: w1, vx: 0, vw: 0 });
    anim.onfinish = () => {
      if (this._anim !== anim) return;
      this._anim = null;
      this._animMeta = null;
      this.moving = false;
      this.thumb.style.willChange = "";
      try { anim.cancel(); } catch { /* ignore */ }
      HLSpring.endExternal?.(this);
      this._state = { x: x1, width: w1, vx: 0, vw: 0 };
      this.savePosition(this._state);
    };
    anim.oncancel = () => {
      if (this._anim !== anim) return;
      this._anim = null;
      this._animMeta = null;
      this.moving = false;
      this.thumb.style.willChange = "";
      HLSpring.endExternal?.(this);
    };
  }
  savePosition(live) {
    if (!this.key) return;
    const st = live || this.getLiveState();
    // 使用 WeakRef 保存 owner，避免 detached DOM 节点因全局 positions Map 永久泄漏。
    const ownerRef = typeof WeakRef === "function" ? new WeakRef(this) : null;
    positions.set(this.key, {
      x: st.x,
      width: st.width,
      vx: st.vx || 0,
      vw: st.vw || 0,
      t: performance.now(),
      ownerRef,
    });
  }
  scrollSelectedIntoView(selected, x, width, smooth, selectionChanged) {
    if (!selected || !this.root.isConnected || this.root.classList.contains("family-overflow")) return;
    const clientW = this.root.clientWidth;
    const scrollW = this.root.scrollWidth;
    if (scrollW <= clientW + 2) return;
    const pad = 16;
    const cur = this.root.scrollLeft;
    const rtl = getComputedStyle(this.root).direction === "rtl";
    if (rtl) {
      const br = this.root.getBoundingClientRect();
      const sr = selected.getBoundingClientRect();
      if (sr.left < br.left + pad || sr.right > br.right - pad) {
        const delta = (sr.left + sr.width / 2) - (br.left + br.width / 2);
        const nextLeft = cur + delta;
        if (smooth && typeof this.root.scrollTo === "function") this.root.scrollTo({ left: nextLeft, behavior: "smooth" });
        else this.root.scrollLeft = nextLeft;
      }
      return;
    }
    const maxScroll = Math.max(0, scrollW - clientW);
    const clipped = x < cur + pad || (x + width) > cur + clientW - pad;
    if (!clipped && !selectionChanged) return;
    const desired = Math.max(0, Math.min(maxScroll, Math.round(x - (clientW - width) / 2)));
    if (Math.abs(desired - cur) <= 1) return;
    if (smooth && typeof this.root.scrollTo === "function") {
      this.root.scrollTo({ left: desired, behavior: "smooth" });
    } else {
      this.root.scrollLeft = desired;
    }
  }
  sync(animate = true, measured = this.measure()) {
    const { buttons, selected, x, width, top, height } = measured;
    this.thumb.hidden = !selected;
    if (!selected || !this.root.isConnected) return;
    if (!width && !height) {
      this.thumb.hidden = true;
      return;
    }
    this._syncing = true;
    try {
      const tabs = this.root.getAttribute("role") === "tablist";
      for (const button of buttons) {
        const attribute = tabs ? "aria-selected" : "aria-pressed";
        const value = String(button === selected);
        if (!button.hasAttribute("data-family-more") && !button.hasAttribute("data-menu-button") && button.getAttribute(attribute) !== value) button.setAttribute(attribute, value);
        if (button.tabIndex !== (button === selected ? 0 : -1)) button.tabIndex = button === selected ? 0 : -1;
      }
    } finally {
      this._syncing = false;
    }
    for (const [property, value] of Object.entries({ top, height })) {
      const next = `${value}px`;
      if (this.thumb.style[property] !== next) this.thumb.style[property] = next;
    }
    const spring = document.documentElement.classList.contains("spring-motion")
      && !document.documentElement.classList.contains("reduce-motion") && !document.hidden;
    const speed = document.documentElement.dataset.motionSpeed;
    const wasInitial = this.initial;
    let carryStart = null;
    if (this.initial) {
      const previous = this.key ? positions.get(this.key) : undefined;
      const now = performance.now();
      const fresh = !!(previous && (previous.t == null || now - previous.t < 1500));
      const trackMax = Math.max(this.root.scrollWidth, this.root.clientWidth, x + width);
      const rawPrevX = fresh && previous.x != null ? previous.x : null;
      const rawPrevW = fresh && previous.width != null ? previous.width : width;
      const clampedW = Math.max(0, Math.min(rawPrevW, trackMax));
      const maxPrevX = Math.max(0, trackMax - Math.max(width, clampedW));
      const clampedX = rawPrevX != null ? Math.max(0, Math.min(rawPrevX, maxPrevX)) : null;
      const canCarry = spring && clampedX != null;
      const keepVel = canCarry && previous && (now - (previous.t ?? 0) < 500);
      const startVx = keepVel ? (previous.vx || 0) : 0;
      const startVw = keepVel ? (previous.vw || 0) : 0;
      this.initial = false;
      const hadMomentum = canCarry && (Math.abs(startVx) > 2 || Math.abs(startVw) > 2);
      animate = canCarry && (Math.abs(clampedX - x) > 0.2 || Math.abs(clampedW - width) > 0.2 || hadMomentum);
      if (animate) {
        carryStart = { x: clampedX, width: clampedW, vx: startVx, vw: startVw };
      } else {
        this.snapThumb(x, width);
      }
    }
    const selectionChanged = !wasInitial && (this.lastX !== x || this.lastWidth !== width);
    if (this.lastX !== x || this.lastWidth !== width || this.lastSpring !== spring || this.lastSpeed !== speed || (wasInitial && animate)) {
      if (spring && (animate || this.moving)) {
        const live = carryStart || this.getLiveState();
        this.glideThumb(live.x, live.width || width, live.vx || 0, live.vw || 0, x, width);
      } else {
        this.snapThumb(x, width);
        this.savePosition({ x, width, vx: 0, vw: 0 });
      }
      this.lastX = x; this.lastWidth = width; this.lastSpring = spring; this.lastSpeed = speed;
    } else if (!this.moving) {
      this.savePosition({ x, width, vx: 0, vw: 0 });
    }
    this._obsW = Math.round(this.root.clientWidth);
    this.scrollSelectedIntoView(selected, x, width, animate && spring, selectionChanged);
    if (this.key && pendingFocus === this.key && !this.root.closest("[inert]")) {
      // The new route's DOM and overflow visibility must settle before focus is
      // restored; a synchronous focus can land on a button that is then hidden.
      if (!this.focusQueued) {
        this.focusQueued = true;
        requestAnimationFrame(() => {
          this.focusQueued = false;
          if (pendingFocus !== this.key || !this.root.isConnected || this.root.closest("[inert]")) return;
          const active = this.buttons().find(button => button.classList.contains("on") || button.classList.contains("active") || button.classList.contains("is-active") || button.getAttribute("aria-selected") === "true" || button.getAttribute("aria-pressed") === "true");
          if (active) { pendingFocus = null; active.focus({ preventScroll: true }); }
        });
      }
    }
  }
  keydown(event) {
    if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    const buttons = this.buttons().filter(button => !button.disabled);
    const index = buttons.indexOf(event.target);
    if (index < 0 || buttons.length < 2) return;
    event.preventDefault();
    const rtl = getComputedStyle(this.root).direction === "rtl";
    const direction = (event.key === "ArrowRight" ? 1 : -1) * (rtl ? -1 : 1);
    const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 :
      (index + direction + buttons.length) % buttons.length;
    buttons[next].focus({ preventScroll: true });
    // More is a menu launcher, never an operation. Arrow/Home/End only focus it.
    if (!buttons[next].hasAttribute("data-family-more") && !buttons[next].hasAttribute("data-menu-button")) {
      pendingFocus = this.key || null;
      buttons[next].click();
    }
  }
  dispose() {
    this._clearPressed();
    if (this.key) {
      const existing = positions.get(this.key);
      const existingOwner = existing?.ownerRef?.deref?.();
      if (!existing || existingOwner === this) {
        const st = this.getLiveState();
        positions.set(this.key, {
          x: st.x,
          width: st.width,
          vx: st.vx || 0,
          vw: st.vw || 0,
          t: performance.now(),
          ownerRef: null,
        });
      }
    }
    pending.delete(this);
    microPending.delete(this);
    resize?.unobserve(this.root);
    this.root.removeEventListener("pointerdown", this._onPointerDown);
    this.root.removeEventListener("pointerup", this._clearPressed);
    this.root.removeEventListener("pointercancel", this._clearPressed);
    this.root.removeEventListener("pointerleave", this._onPointerLeave);
    this.root.removeEventListener("click", this._onClick);
    this.root.removeEventListener("keydown", this._onKeydown);
    this.root.removeEventListener("family-overflow-select", this._onOverflowSelect);
    this.thumb.style.willChange = "";
    this.cancelAnim();
    HLSpring.stop(this.thumb);
  }
}

function isSkippableSubtree(node) {
  if (node instanceof SVGElement) return true;
  const tag = node.tagName;
  if (tag === "PRE" || tag === "CODE" || tag === "STYLE" || tag === "SCRIPT") return true;
  const cl = node.classList;
  return cl.contains("katex") || cl.contains("cm-editor") || cl.contains("edu-slot");
}

function registerControl(node) {
  if (instances.has(node)) return;
  if (node.tagName === "INPUT" && node.type === "range") {
    instances.set(node, new RangeControl(node));
    activeCount++;
  } else if (node.classList.length > 0 && node.matches(SEGMENTS)) {
    instances.set(node, new SegmentedControl(node));
    activeCount++;
  }
}

const textareaResizers = new WeakMap();

function shouldSkipTextareaResizer(ta) {
  if (!(ta instanceof Element) || !ta.matches("textarea, .io-area") || textareaResizers.has(ta)) return true;
  if (ta.hidden || ta.hasAttribute("data-no-resize") || ta.closest(".io-unified-box, .cm-editor, .exp-editor-dialog, .qc-grid")) return true;
  return false;
}

function attachTextareaBottomResizer(ta) {
  if (shouldSkipTextareaResizer(ta)) return;
  const hostParent = ta.parentElement;
  if (!hostParent) return;
  // If textarea sits inside a horizontal flex wrapper (e.g. .param-bigbox / .secret-field),
  // place the drag bar cleanly below that wrapper rather than beside the textarea.
  const anchor = (hostParent.classList.contains("param-bigbox") || hostParent.classList.contains("secret-field"))
    ? hostParent
    : ta;
  if (!anchor.parentElement) return;
  if (anchor.nextElementSibling?.classList.contains("textarea-bottom-resizer")) return;
  const bar = document.createElement("div");
  bar.className = "io-bottom-resizer textarea-bottom-resizer";
  bar.setAttribute("role", "separator");
  bar.setAttribute("aria-orientation", "horizontal");
  bar.tabIndex = 0;
  let drag = null;
  const minH = 64;
  const maxH = () => Math.max(240, Math.round(window.innerHeight * 0.78));
  const apply = (px) => {
    const clamped = Math.round(Math.max(minH, Math.min(maxH(), px)));
    ta.style.height = `${clamped}px`;
    bar.setAttribute("aria-valuenow", String(clamped));
  };
  const end = () => {
    if (drag && bar.hasPointerCapture?.(drag.id)) bar.releasePointerCapture(drag.id);
    drag = null;
    bar.classList.remove("is-resizing");
    document.documentElement.classList.remove("is-io-resizing");
  };
  bar.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || ta.hidden) return;
    event.preventDefault();
    drag = { id: event.pointerId, startY: event.clientY, startH: ta.getBoundingClientRect().height };
    bar.setPointerCapture?.(event.pointerId);
    bar.classList.add("is-resizing");
    document.documentElement.classList.add("is-io-resizing");
  });
  bar.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    apply(drag.startH + (event.clientY - drag.startY));
  });
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) bar.addEventListener(name, end);
  bar.addEventListener("dblclick", () => { ta.style.removeProperty("height"); bar.removeAttribute("aria-valuenow"); });
  bar.addEventListener("keydown", (event) => {
    const step = event.shiftKey ? 48 : 16;
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      apply(ta.getBoundingClientRect().height + (event.key === "ArrowDown" ? step : -step));
    } else if (event.key === "Enter" || event.key === "Home") {
      event.preventDefault();
      ta.style.removeProperty("height");
      bar.removeAttribute("aria-valuenow");
    }
  });
  anchor.after(bar);
  textareaResizers.set(ta, { bar, dispose: () => { end(); bar.remove(); } });
}

function mount(node) {
  if (!(node instanceof Element) || isSkippableSubtree(node)) return;
  registerControl(node);
  if (node.matches("textarea, .io-area")) attachTextareaBottomResizer(node);
  if (node.firstElementChild === null) return;
  for (const child of node.querySelectorAll(`input[type="range"], ${SEGMENTS}, textarea, .io-area`)) {
    if (child.matches("textarea, .io-area")) attachTextareaBottomResizer(child);
    else registerControl(child);
  }
}

function unmount(node) {
  if (!(node instanceof Element)) return;
  const taInst = textareaResizers.get(node);
  if (taInst) { taInst.dispose(); textareaResizers.delete(node); }
  if (node.firstElementChild !== null && !isSkippableSubtree(node)) {
    for (const ta of node.querySelectorAll("textarea, .io-area")) {
      const ti = textareaResizers.get(ta);
      if (ti) { ti.dispose(); textareaResizers.delete(ta); }
    }
  }
  if (activeCount === 0) return;
  const own = instances.get(node);
  if (own) {
    own.dispose();
    instances.delete(node);
    activeCount--;
  }
  if (activeCount === 0 || node.firstElementChild === null || isSkippableSubtree(node)) return;
  for (const child of node.querySelectorAll(".m3-slider, .m3-segmented")) {
    const inst = instances.get(child);
    if (inst) {
      inst.dispose();
      instances.delete(child);
      activeCount--;
      if (activeCount === 0) break;
    }
  }
}

export function syncRange(input) {
  if (!input) return;
  if (!instances.has(input)) {
    const ctrl = new RangeControl(input);
    if (input.isConnected) {
      instances.set(input, ctrl);
      activeCount++;
    } else {
      ctrl.sync();
      ctrl.dispose();
      return;
    }
  }
  instances.get(input).sync();
}

// Family overflow changes visibility without changing operation selection.
export function syncSegmentedControl(root, animate = false) {
  mount(root);
  const control = instances.get(root);
  if (control) {
    if (animate) scheduleMicroSync(control, true);
    else scheduleSync(control, false);
  }
}

export function initSharedControls() {
  if (initialized) return;
  initialized = true;
  document.addEventListener('click', anchorSelection, true);
  mount(document.body);
  const preferencesChanged = () => {
    const batch = [...document.querySelectorAll(".m3-segmented")].map(root => instances.get(root))
      .filter(Boolean).map(control => [control, control.measure()]);
    for (const [control, measured] of batch) control.sync(false, measured);
  };
  new MutationObserver(preferencesChanged).observe(document.documentElement,
    { attributes: true, attributeFilter: ["class", "data-motion-speed"] });
  document.addEventListener("visibilitychange", preferencesChanged);
  document.addEventListener("load", event => {
    if (event.target?.tagName === "LINK") preferencesChanged();
  }, true);
  document.fonts?.addEventListener?.("loadingdone", preferencesChanged);
  new MutationObserver(records => {
    const changed = new Map();
    const schedule = (control, animate) => { if (control) changed.set(control, changed.get(control) || animate); };
    for (const record of records) {
      if (record.type === "childList") {
        for (const node of record.removedNodes) { if (!node.isConnected) unmount(node); }
        for (const node of record.addedNodes) mount(node);
      } else {
        const direct = instances.get(record.target);
        if (direct) schedule(direct, false);
        const parent = record.target.parentElement;
        const parentControl = parent ? instances.get(parent) : null;
        if (parentControl && parentControl.measure && !parentControl._syncing) schedule(parentControl, true);
      }
    }
    for (const [control, animate] of changed) {
      if (control.measure) {
        if (animate) scheduleMicroSync(control, true);
        else scheduleSync(control, false);
      } else control.sync();
    }
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "min", "max", "value", "aria-selected", "aria-pressed"] });
}

/**
 * Canonical project M3/Telegram number stepper ([−][input][＋]),
 * replacing native browser <input type="number"> spinners everywhere in main UI.
 */
export function createNumberStepper({
  value = "",
  min = null,
  max = null,
  step = 1,
  decimal = false,
  id = "",
  className = "",
  inputClassName = "",
  placeholder = "",
  ariaLabel = "",
  decLabel = "−",
  incLabel = "+",
  attrs = null,
  onInput = null,
  onChange = null,
} = {}) {
  const stepNum = Number.isFinite(Number(step)) && Number(step) > 0 ? Number(step) : 1;
  const minNum = min !== null && min !== "" && Number.isFinite(Number(min)) ? Number(min) : null;
  const maxNum = max !== null && max !== "" && Number.isFinite(Number(max)) ? Number(max) : null;
  const isDecimal = decimal || !Number.isInteger(stepNum);
  const decimals = isDecimal ? Math.min(8, (String(stepNum).split(".")[1] || "").length) : 0;

  const wrap = document.createElement("div");
  wrap.className = "stepper" + (className ? " " + className : "");

  const inp = document.createElement("input");
  inp.type = "text";
  inp.inputMode = isDecimal ? "decimal" : "numeric";
  inp.className = "stepper-inp" + (inputClassName ? " " + inputClassName : "");
  inp.autocomplete = "off";
  inp.spellcheck = false;
  inp.setAttribute("role", "spinbutton");
  if (id) inp.id = id;
  if (placeholder) inp.placeholder = placeholder;
  if (ariaLabel) inp.setAttribute("aria-label", ariaLabel);
  if (minNum !== null) { inp.dataset.min = String(minNum); inp.setAttribute("aria-valuemin", String(minNum)); }
  if (maxNum !== null) { inp.dataset.max = String(maxNum); inp.setAttribute("aria-valuemax", String(maxNum)); }
  inp.dataset.step = String(stepNum);
  if (attrs && typeof attrs === "object") {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === "class" || k === "className") {
        for (const cls of String(v).split(/\s+/).filter(Boolean)) inp.classList.add(cls);
      } else if (["min", "max", "step", "type", "inputmode", "inputMode", "value"].includes(k)) {
        continue;
      } else if (k.startsWith("on") && typeof v === "function") {
        inp.addEventListener(k.slice(2).toLowerCase(), v);
      } else {
        inp.setAttribute(k, v === true ? "" : String(v));
      }
    }
  }
  inp.value = value === undefined || value === null ? "" : String(value);
  if (inp.value !== "" && Number.isFinite(Number(inp.value))) inp.setAttribute("aria-valuenow", inp.value);

  const clamp = (n, { roundToStep = false } = {}) => {
    if (!Number.isFinite(n)) return n;
    let out = n;
    if (minNum !== null && out < minNum) out = minNum;
    if (maxNum !== null && out > maxNum) out = maxNum;
    // 仅在步进加减时消除 IEEE-754 浮点尾数误差（保留用户输入的小数精度，不强行四舍五入到 2 位）。
    if (isDecimal) {
      const prec = roundToStep ? Math.max(decimals, 8) : 10;
      const factor = Math.pow(10, prec);
      out = Math.round(out * factor) / factor;
    }
    return out;
  };

  const commit = (n, fireChange = true, opts = {}) => {
    const v = clamp(n, opts);
    if (!Number.isFinite(v)) return;
    const str = String(v);
    if (inp.value !== str) inp.value = str;
    inp.setAttribute("aria-valuenow", str);
    inp.dispatchEvent(new Event("input", { bubbles: true }));
    if (fireChange) inp.dispatchEvent(new Event("change", { bubbles: true }));
  };

  const bump = (dir) => {
    if (inp.disabled || inp.readOnly) return;
    const raw = inp.value.trim();
    const cur = raw === "" ? NaN : Number(raw);
    const base = Number.isFinite(cur) ? cur : (minNum ?? 0);
    const next = Number.isFinite(cur) ? base + dir * stepNum : (dir > 0 ? base : base);
    commit(next, true, { roundToStep: true });
  };

  const makeBtn = (iconName, dir, label) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "stepper-btn";
    b.tabIndex = -1;
    b.setAttribute("aria-label", label);
    const sp = document.createElement("span");
    sp.className = "msym";
    sp.setAttribute("aria-hidden", "true");
    sp.innerHTML = icon(iconName);
    b.append(sp);
    b.addEventListener("click", () => bump(dir));
    return b;
  };

  const decBtn = makeBtn("remove", -1, decLabel);
  const incBtn = makeBtn("add", 1, incLabel);

  inp.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp") { e.preventDefault(); bump(1); }
    else if (e.key === "ArrowDown") { e.preventDefault(); bump(-1); }
  });
  inp.addEventListener("blur", () => {
    const raw = inp.value.trim();
    if (raw === "") return;
    const n = Number(raw);
    if (Number.isFinite(n)) {
      const v = clamp(n);
      const str = String(v);
      if (inp.value !== str) {
        inp.value = str;
        inp.dispatchEvent(new Event("input", { bubbles: true }));
        inp.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }
  });
  if (typeof onInput === "function") inp.addEventListener("input", () => onInput(inp.value, Number(inp.value)));
  if (typeof onChange === "function") inp.addEventListener("change", () => onChange(inp.value, Number(inp.value)));

  wrap.append(decBtn, inp, incBtn);

  const syncDisabled = () => {
    const off = inp.disabled || inp.readOnly;
    decBtn.disabled = off;
    incBtn.disabled = off;
  };
  syncDisabled();

  return {
    wrap,
    input: inp,
    decBtn,
    incBtn,
    syncDisabled,
    getValue: () => Number(inp.value),
    setValue: (v) => { inp.value = v === undefined || v === null ? "" : String(v); },
  };
}
