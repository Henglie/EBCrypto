import { getOpLayout } from './layoutPreferences.js';

const RATIO_KEY = 'ebctf.workbenchRatios';
const sessionRatios = new Map();
export function loadWorkbenchRatio(key) {
  if (!key) return .5;
  try {
    const value = JSON.parse(localStorage.getItem(RATIO_KEY) || '{}')[key];
    if (typeof value === 'number' && Number.isFinite(value) && value > 0 && value < 1) return value;
  } catch { /* Session memory still works when storage is unavailable. */ }
  return sessionRatios.get(key) ?? .5;
}
function saveRatio(key, ratio) {
  if (!key) return;
  sessionRatios.set(key, ratio);
  try {
    let saved = JSON.parse(localStorage.getItem(RATIO_KEY) || '{}');
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) saved = {};
    localStorage.setItem(RATIO_KEY, JSON.stringify({ ...saved, [key]: ratio }));
  } catch { /* Keep this tool's session preference. */ }
}

export function attachOpWorkbench(workbench) {
  const key = workbench.dataset.workbenchKey;
  let preferredRatio = loadWorkbenchRatio(key);
  const splitter = workbench.querySelector('.op-splitter');
  const config = workbench.querySelector('.op-config');
  let mobileSettings = null;
  const settingsSlots = new Map();
  function syncMobileSettings(mobile) {
    if (workbench.classList.contains('special-workbench')) return;
    if (mobile && !mobileSettings) {
      const content = [...config.children].filter(n => !n.matches('.op-head, .fam-seg, #dirSeg'));
      if (!content.length) return;
      mobileSettings = document.createElement('details'); mobileSettings.className = 'op-mobile-settings';
      mobileSettings.open = workbench.dataset.inputMode === 'none';
      const summary = document.createElement('summary');
      summary.textContent = window.__ebctfIsCnBase?.() === false ? 'Parameters and options' : '参数与选项';
      mobileSettings.append(summary);
      for (const node of content) {
        const slot = document.createComment('configuration position'); node.before(slot); settingsSlots.set(node, slot);
        mobileSettings.append(node);
      }
      config.append(mobileSettings);
    } else if (!mobile && mobileSettings) {
      for (const [node, slot] of settingsSlots) { slot.replaceWith(node); }
      settingsSlots.clear(); mobileSettings.remove(); mobileSettings = null;
    }
  }
  const landscape = matchMedia('(orientation: landscape)');
  const wide = matchMedia('(min-width: 861px)');
  // A phone's software keyboard changes viewport orientation, not device layout.
  const portraitTouch = () => matchMedia('(pointer: coarse)').matches &&
    (screen.orientation?.type?.startsWith('portrait') || (!screen.orientation && screen.width < screen.height));
  const canSplit = () => wide.matches && landscape.matches && !portraitTouch() &&
    workbench.clientWidth >= 680 && getOpLayout() !== 'traditional';
  let width = 0, splitterWidth = 0, available = 0, actual = 0, minimum = 0, maximum = 0, drag = null;
  const rtl = () => getComputedStyle(workbench).direction === 'rtl';
  const stop = () => {
    if (drag && splitter.hasPointerCapture(drag.id)) splitter.releasePointerCapture(drag.id);
    drag = null;
    workbench.classList.remove('is-resizing');
  };
  const attr = (node, name, value) => { if (node.getAttribute(name) !== value) node.setAttribute(name, value); };
  function layout(entries) {
    const observed = Array.isArray(entries);
    const split = canSplit();
    syncMobileSettings(!wide.matches || portraitTouch());
    const modeChanged = workbench.dataset.layout !== (split ? 'split' : 'stack');
    attr(workbench, 'data-layout', split ? 'split' : 'stack');
    if (splitter.tabIndex !== (split ? 0 : -1)) splitter.tabIndex = split ? 0 : -1;
    attr(splitter, 'aria-hidden', String(!split));
    if (!split) { stop(); return; }
    // Pre-apply preferred split tracks before the first geometric read so a single
    // layout pass satisfies both workbench measurement and downstream microtask reads.
    if (!workbench.style.getPropertyValue('--op-config-fr')) {
      const seed = Math.round(preferredRatio * 1e6) / 1e6;
      workbench.style.setProperty('--op-config-fr', `${seed}fr`);
      workbench.style.setProperty('--op-data-fr', `${1 - seed}fr`);
    }
    if (observed) {
      for (const entry of entries) {
        const size = entry.borderBoxSize?.[0]?.inlineSize ?? entry.contentRect.width;
        if (entry.target === workbench) width = size;
        else if (entry.target === splitter) splitterWidth = size;
      }
    } else {
      width = workbench.getBoundingClientRect().width;
    }
    if (!observed || modeChanged) splitterWidth = splitter.getBoundingClientRect().width;
    available = Math.max(0, width - splitterWidth);
    minimum = Math.min(240, available * .3);
    maximum = available - minimum;
    actual = Math.max(minimum, Math.min(maximum, available * preferredRatio));
    const ratio = available > 0 ? Math.round(actual / available * 1e6) / 1e6 : .5;
    for (const [name, value] of [['--op-config-fr', `${ratio}fr`], ['--op-data-fr', `${1 - ratio}fr`]]) {
      if (workbench.style.getPropertyValue(name) !== value) workbench.style.setProperty(name, value);
    }
    attr(splitter, 'aria-valuemin', String(Math.ceil(minimum)));
    attr(splitter, 'aria-valuemax', String(Math.floor(maximum)));
    attr(splitter, 'aria-valuenow', String(Math.round(actual)));
  }
  const resize = value => { preferredRatio = Math.max(minimum, Math.min(maximum, value)) / (available || 1); saveRatio(key, preferredRatio); layout(); };
  const reset = () => { preferredRatio = .5; saveRatio(key, preferredRatio); layout(); };
  splitter.addEventListener('pointerdown', event => {
    if (event.button !== 0 || workbench.dataset.layout !== 'split') return;
    layout();
    event.preventDefault();
    splitter.focus({ preventScroll: true });
    drag = { id: event.pointerId, x: event.clientX, width: actual };
    splitter.setPointerCapture(event.pointerId);
    workbench.classList.add('is-resizing');
  });
  splitter.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    resize(drag.width + (event.clientX - drag.x) * (rtl() ? -1 : 1));
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) splitter.addEventListener(name, stop);
  splitter.addEventListener('dblclick', reset);
  splitter.addEventListener('keydown', event => {
    if (workbench.dataset.layout !== 'split') return;
    layout();
    const step = event.shiftKey ? 48 : 16;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      resize(actual + (event.key === 'ArrowRight' ? step : -step) * (rtl() ? -1 : 1));
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault(); resize(event.key === 'Home' ? minimum : maximum);
    } else if (event.key === 'Enter') {
      event.preventDefault(); reset();
    } else if (event.key === 'Escape' && drag) {
      const start = drag.width; stop(); resize(start);
    }
  });
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(layout) : null;
  if (observer) {
    observer.observe(workbench);
    observer.observe(splitter);
  }
  landscape.addEventListener('change', layout);
  wide.addEventListener('change', layout);
  screen.orientation?.addEventListener?.('change', layout);
  window.addEventListener('resize', layout);
  window.addEventListener('ebctf:op-layout', layout);
  if (observer) {
    // Seed split mode & track ratio synchronously without forcing a layout pass;
    // ResizeObserver delivers exact geometry before first paint.
    const split = canSplit();
    syncMobileSettings(!wide.matches || portraitTouch());
    attr(workbench, 'data-layout', split ? 'split' : 'stack');
    if (splitter.tabIndex !== (split ? 0 : -1)) splitter.tabIndex = split ? 0 : -1;
    attr(splitter, 'aria-hidden', String(!split));
    if (split) {
      const seed = Math.round(preferredRatio * 1e6) / 1e6;
      workbench.style.setProperty('--op-config-fr', `${seed}fr`);
      workbench.style.setProperty('--op-data-fr', `${1 - seed}fr`);
    }
  } else {
    layout();
  }
  // IO keeps focus without scrolling the workspace past its operation title.
  const focusConfig = event => {
    if (workbench.dataset.layout !== 'split') return;
    const target = event.target.getBoundingClientRect(), box = config.getBoundingClientRect();
    if (target.top < box.top + 8) config.scrollTop += target.top - box.top - 8;
    else if (target.bottom > box.bottom - 8) config.scrollTop += target.bottom - box.bottom + 8;
  };
  config.addEventListener('focusin', focusConfig);
  return () => {
    stop(); observer?.disconnect();
    landscape.removeEventListener('change', layout);
    wide.removeEventListener('change', layout);
    screen.orientation?.removeEventListener?.('change', layout);
    window.removeEventListener('resize', layout);
    window.removeEventListener('ebctf:op-layout', layout);
    config.removeEventListener('focusin', focusConfig);
  };
}
