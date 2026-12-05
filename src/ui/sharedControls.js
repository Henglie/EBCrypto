import { HLSpring } from "./spring.js";

const SEGMENTS = ".dir-seg, .uv-tabs, .qc-tabs, .ds-depth-row, .io-coding-seg, .uv-ids-subtabs, .imgops-tabs, .stegsolve-tabs, .sspage-tabs";
const instances = new WeakMap();
const positions = new Map();
let pendingFocus = null;
let initialized = false;
const pending = new Map();
let syncFrame = 0;
function scheduleSync(control, animate = false) {
  pending.set(control, pending.get(control) || animate);
  if (syncFrame) return;
  syncFrame = requestAnimationFrame(() => {
    syncFrame = 0;
    const batch = [...pending].filter(([control]) => control.root?.isConnected)
      .map(([control, animated]) => [control, animated, control.measure()]);
    pending.clear();
    for (const [control, animated, measured] of batch) control.sync(animated, measured);
  });
}
const resize = typeof ResizeObserver === "function" ? new ResizeObserver(entries => {
  for (const { target } of entries) {
    const control = instances.get(target);
    if (control) scheduleSync(control, false);
  }
}) : null;

// One range implementation for decode strength, image adjustments and StegSolve.
class RangeControl {
  constructor(input) {
    this.input = input;
    input.classList.add("m3-slider");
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
    if (input.style.getPropertyValue('--range-progress') !== value) input.style.setProperty('--range-progress', value);
  }
  dispose() {}
}

class SegmentedControl {
  constructor(root) {
    this.root = root;
    this.initial = true;
    this.key = root.dataset.segmentKey || root.id ||
      (root.matches(".qc-tabs") ? "quickconv-tabs" : root.matches(".uv-tabs") ? "inspect-tabs" :
        root.matches(".ds-tabs") ? "decode-scope" : root.matches(".ds-depth-row") ? "decode-depth" : "");
    root.classList.add("m3-segmented");
    if (!root.hasAttribute("role")) root.setAttribute("role", "group");
    this.thumb = document.createElement("span");
    this.thumb.className = "m3-segment-thumb";
    this.thumb.setAttribute("aria-hidden", "true");
    root.append(this.thumb);
    root.addEventListener("click", () => scheduleSync(this, true));
    root.addEventListener("keydown", event => this.keydown(event));
    root.addEventListener("family-overflow-select", () => { pendingFocus = this.key || null; });
    resize?.observe(root);
    scheduleSync(this);
  }
  buttons() { return Array.from(this.root.children).filter(node => node.tagName === "BUTTON" && !node.hidden && node.getAttribute("aria-hidden") !== "true"); }
  measure() {
    const buttons = this.buttons();
    const selected = buttons.find(button => button.classList.contains("on") || button.classList.contains("active")) ||
      buttons.find(button => button.getAttribute("aria-selected") === "true");
    return { buttons, selected, x: selected?.offsetLeft, width: selected?.offsetWidth, top: selected?.offsetTop, height: selected?.offsetHeight };
  }
  sync(animate = true, measured = this.measure()) {
    const { buttons, selected, x, width, top, height } = measured;
    this.thumb.hidden = !selected;
    if (!selected || !this.root.isConnected) return;
    const tabs = this.root.getAttribute("role") === "tablist";
    for (const button of buttons) {
      const attribute = tabs ? "aria-selected" : "aria-pressed";
      const value = String(button === selected);
      if (!button.hasAttribute("data-family-more") && !button.hasAttribute('data-menu-button') && button.getAttribute(attribute) !== value) button.setAttribute(attribute, value);
      if (button.tabIndex !== (button === selected ? 0 : -1)) button.tabIndex = button === selected ? 0 : -1;
    }
    for (const [property, value] of Object.entries({ top, height })) {
      const next = `${value}px`;
      if (this.thumb.style[property] !== next) this.thumb.style[property] = next;
    }
    const spring = document.documentElement.classList.contains("spring-motion")
      && !document.documentElement.classList.contains("reduce-motion") && !document.hidden;
    const speed = document.documentElement.dataset.motionSpeed;
    if (this.initial) {
      const previous = this.key && !this.root.classList.contains("family-overflow") ? positions.get(this.key) : undefined;
      HLSpring.set(this.thumb, { x: spring && previous != null ? previous : x, width });
      this.initial = false;
      animate = spring && previous != null && previous !== x;
    }
    if (this.lastX !== x || this.lastWidth !== width || this.lastSpring !== spring || this.lastSpeed !== speed) {
      if (spring && (animate || this.moving)) {
        this.moving = true;
        HLSpring.to(this.thumb, { x, width }, { stiffness: 700, dampingRatio: 1, onRest: () => { this.moving = false; } });
      } else {
        this.moving = false;
        HLSpring.set(this.thumb, { x, width });
      }
      this.lastX = x; this.lastWidth = width; this.lastSpring = spring; this.lastSpeed = speed;
    }
    if (this.key) positions.set(this.key, x);
    if (this.key && pendingFocus === this.key && !this.root.closest('[inert]')) {
      // The new route's DOM and overflow visibility must settle before focus is
      // restored; a synchronous focus can land on a button that is then hidden.
      if (!this.focusQueued) {
        this.focusQueued = true;
        requestAnimationFrame(() => {
          this.focusQueued = false;
          if (pendingFocus !== this.key || !this.root.isConnected || this.root.closest('[inert]')) return;
          const active = this.buttons().find(button => button.classList.contains("on") || button.classList.contains("active") || button.getAttribute("aria-selected") === "true");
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
    if (!buttons[next].hasAttribute("data-family-more") && !buttons[next].hasAttribute('data-menu-button')) {
      pendingFocus = this.key || null;
      buttons[next].click();
    }
  }
  dispose() { pending.delete(this); resize?.unobserve(this.root); HLSpring.stop(this.thumb); }
}

function mount(node) {
  if (!(node instanceof Element)) return;
  if (!instances.has(node)) {
    if (node.matches('input[type="range"]')) {
      const control = new RangeControl(node); instances.set(node, control);
    } else if (node.matches(SEGMENTS)) instances.set(node, new SegmentedControl(node));
  }
  for (const child of node.querySelectorAll(`input[type="range"], ${SEGMENTS}`)) mount(child);
}

function unmount(node) {
  if (!(node instanceof Element)) return;
  instances.get(node)?.dispose(); instances.delete(node);
  for (const child of node.querySelectorAll(".m3-slider, .m3-segmented")) {
    instances.get(child)?.dispose(); instances.delete(child);
  }
}

export function syncRange(input) {
  if (!instances.has(input)) instances.set(input, new RangeControl(input));
  instances.get(input).sync();
}

// Family overflow changes visibility without changing operation selection.
export function syncSegmentedControl(root, animate = false) {
  mount(root);
  const control = instances.get(root);
  if (control) scheduleSync(control, animate);
}

export function initSharedControls() {
  if (initialized) return;
  initialized = true;
  mount(document.body);
  const preferencesChanged = () => {
    const batch = [...document.querySelectorAll('.m3-segmented')].map(root => instances.get(root))
      .filter(Boolean).map(control => [control, control.measure()]);
    for (const [control, measured] of batch) control.sync(false, measured);
  };
  new MutationObserver(preferencesChanged).observe(document.documentElement,
    { attributes: true, attributeFilter: ['class', 'data-motion-speed'] });
  document.addEventListener('visibilitychange', preferencesChanged);
  new MutationObserver(records => {
    const changed = new Map();
    const schedule = (control, animate) => { if (control) changed.set(control, changed.get(control) || animate); };
    for (const record of records) {
      if (record.type === "childList") {
        for (const node of record.removedNodes) { if (!node.isConnected) unmount(node); }
        for (const node of record.addedNodes) mount(node);
      } else {
        schedule(instances.get(record.target), false);
        if (record.target.parentElement?.matches(SEGMENTS)) schedule(instances.get(record.target.parentElement), true);
      }
    }
    for (const [control, animate] of changed) {
      if (control.measure) scheduleSync(control, animate);
      else control.sync();
    }
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "min", "max", "value", "aria-selected"] });
}
