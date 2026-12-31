import { enterSurface, exitSurface, animateFeedback } from './expressiveMotion.js';
import { captureListPositions, animateListPositions } from './navigationMotion.js';
import { icon } from './icons.js';

let toastStack = null;
let toastSeq = 0;
const MAX_TOASTS = 4;
const toastMeta = new WeakMap();
const toastClosing = new WeakSet();
const actions = new WeakMap();

const TONE_ICON = Object.freeze({
  info: 'info',
  success: 'check_circle',
  warning: 'warning',
  danger: 'error',
  error: 'error',
});

function toastDirection(doc) {
  try {
    return getComputedStyle(doc.documentElement).direction === 'rtl' ? -1 : 1;
  } catch {
    return 1;
  }
}

function ensureToastStack() {
  if (toastStack?.isConnected) return toastStack;
  toastStack = document.createElement('div');
  toastStack.className = 'toast-stack';
  document.body.append(toastStack);
  return toastStack;
}

function clearToastTimer(meta) {
  if (!meta || !meta.timer) return;
  clearTimeout(meta.timer);
  meta.timer = 0;
}

function scheduleToastDismiss(node, meta) {
  if (!meta || meta.persistent || !(meta.remaining > 0) || toastClosing.has(node)) return;
  clearToastTimer(meta);
  meta.startedAt = performance.now();
  meta.timer = setTimeout(() => dismissToast(node, 'timeout'), meta.remaining);
}

/** Dismiss a notification card with Telegram-style spring glide toward the corner edge. */
export function dismissToast(node, reason = 'manual') {
  if (!node || toastClosing.has(node)) return;
  toastClosing.add(node);
  const meta = toastMeta.get(node);
  clearToastTimer(meta);
  const stack = toastStack;
  const dir = toastDirection(node.ownerDocument || document);
  exitSurface(
    node,
    () => {
      const before = stack?.isConnected ? captureListPositions(stack, 'toastKey') : null;
      toastClosing.delete(node);
      toastMeta.delete(node);
      node.remove();
      if (stack?.isConnected) {
        if (stack.childElementCount === 0) {
          stack.remove();
          if (toastStack === stack) toastStack = null;
        } else if (before) {
          animateListPositions(stack, 'toastKey', before);
        }
      }
      if (typeof meta?.onDismiss === 'function') meta.onDismiss(reason);
    },
    dir * 24,
    { axis: 'x', duration: 170, scale: 0.96 },
  );
}

/** Bottom-right Windows-style notification stack with Telegram-style spring glide.
 * Supports transient toasts and persistent actionable notifications (e.g. update alerts).
 * The reading interval is independent of motion cadence and reduced motion. */
export function showToast(message, options = {}) {
  if (typeof document === 'undefined' || !document.body) return null;
  const {
    duration = 2800,
    tone = 'info',
    iconName = null,
    title = '',
    actions: actionDefs = null,
    persistent = false,
    dismissible = false,
    className = '',
    id = null,
    onDismiss = null,
  } = options || {};

  const stack = ensureToastStack();
  if (id) {
    const existing = stack.querySelector(`[data-toast-id="${CSS.escape(String(id))}"]`);
    if (existing && !toastClosing.has(existing)) {
      const existingMeta = toastMeta.get(existing);
      const msgEl = existing.querySelector('.toast-msg');
      if (msgEl) msgEl.textContent = String(message ?? '');
      if (existingMeta && !persistent && duration > 0) {
        existingMeta.remaining = duration;
        scheduleToastDismiss(existing, existingMeta);
      }
      const dir = toastDirection(document);
      enterSurface(existing, dir * 18, { axis: 'x', duration: 220, scale: 0.97 });
      return existing;
    }
  }

  const before = captureListPositions(stack, 'toastKey');
  const active = [...stack.children].filter((el) => !toastClosing.has(el));
  while (active.length >= MAX_TOASTS) {
    const victim = active.find((el) => !toastMeta.get(el)?.persistent) || active[0];
    if (!victim) break;
    active.splice(active.indexOf(victim), 1);
    dismissToast(victim, 'overflow');
  }

  const normalizedTone = tone === 'error' ? 'danger' : (TONE_ICON[tone] ? tone : 'info');
  const node = document.createElement('div');
  node.className = className ? `toast ${className}` : 'toast';
  node.dataset.toastKey = String(++toastSeq);
  node.dataset.tone = normalizedTone;
  node.setAttribute('data-ui-role', 'toast');
  if (id) node.dataset.toastId = String(id);
  node.setAttribute('role', normalizedTone === 'danger' ? 'alert' : 'status');
  node.setAttribute('aria-live', normalizedTone === 'danger' ? 'assertive' : 'polite');
  node.setAttribute('aria-atomic', 'true');

  const main = document.createElement('div');
  main.className = 'toast-main';

  const glyphName = iconName === false ? null : (iconName || TONE_ICON[normalizedTone]);
  if (glyphName) {
    const icoWrap = document.createElement('span');
    icoWrap.className = 'toast-ico';
    icoWrap.setAttribute('aria-hidden', 'true');
    icoWrap.innerHTML = icon(glyphName);
    main.append(icoWrap);
  }

  const body = document.createElement('div');
  body.className = 'toast-body';
  if (title) {
    const titleEl = document.createElement('div');
    titleEl.className = 'toast-title';
    titleEl.textContent = String(title);
    body.append(titleEl);
  }
  const msgEl = document.createElement('div');
  msgEl.className = 'toast-msg';
  msgEl.textContent = String(message ?? '');
  body.append(msgEl);
  main.append(body);
  node.append(main);

  if (Array.isArray(actionDefs) && actionDefs.length) {
    const actRow = document.createElement('div');
    actRow.className = 'toast-actions';
    for (const def of actionDefs) {
      if (!def || !def.label) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = def.className || (def.primary ? 'toast-btn toast-btn-primary' : 'toast-btn');
      btn.textContent = String(def.label);
      btn.addEventListener('click', () => {
        if (typeof def.onClick === 'function') def.onClick(node, () => dismissToast(node, 'action'));
        if (def.dismiss !== false) dismissToast(node, 'action');
      });
      actRow.append(btn);
    }
    node.append(actRow);
  }

  if (dismissible || persistent) {
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'toast-close';
    closeBtn.setAttribute('aria-label', '×');
    closeBtn.innerHTML = icon('close');
    closeBtn.addEventListener('click', () => dismissToast(node, 'close'));
    node.append(closeBtn);
  }

  const meta = {
    timer: 0,
    remaining: persistent ? 0 : Math.max(0, Number(duration) || 0),
    startedAt: 0,
    persistent: Boolean(persistent),
    onDismiss,
  };
  toastMeta.set(node, meta);

  node.addEventListener('pointerenter', () => {
    if (!meta.timer) return;
    const elapsed = performance.now() - meta.startedAt;
    meta.remaining = Math.max(400, meta.remaining - elapsed);
    clearToastTimer(meta);
  });
  node.addEventListener('pointerleave', () => {
    scheduleToastDismiss(node, meta);
  });

  stack.append(node);
  animateListPositions(stack, 'toastKey', before, node.dataset.toastKey);

  const dir = toastDirection(document);
  enterSurface(node, dir * 28, { axis: 'x', duration: 260, scale: 0.94 });
  scheduleToastDismiss(node, meta);
  return node;
}

/** Report the actual async outcome without changing the control's label/size.
 * Application callbacks own cancellation and whether a result is still valid. */
export function runControlAction(button, action, { pending, success, failure, status, notify = showToast } = {}) {
  const old = button && actions.get(button);
  if (old?.pending) return old.promise;
  if (button?.disabled) return Promise.resolve(false);
  old?.clear();
  let delay = 0, reset = 0, indicator = null, stopMotion = () => {}, feedback = false;
  const busy = button?.getAttribute('aria-busy');
  const hadFocus = button === document.activeElement;
  const entry = { pending: true, promise: null, clear() {
    clearTimeout(delay); clearTimeout(reset); stopMotion(); indicator?.remove();
    if (button && actions.get(button) === entry) { delete button.dataset.controlFeedback; actions.delete(button); }
  } };
  function mark(state) {
    if (!button?.isConnected) return;
    button.dataset.controlFeedback = state;
    feedback = state !== 'pending';
    const glyph = button.querySelector('[data-control-icon], .msym');
    if (glyph && !indicator) {
      indicator = document.createElement('span'); indicator.className = 'control-indicator';
      indicator.setAttribute('aria-hidden', 'true'); glyph.append(indicator);
    }
    if (indicator) {
      stopMotion();
      if (state === 'success') indicator.innerHTML = icon('check');
      else indicator.textContent = state === 'error' ? '!' : '';
      if (state !== 'pending') stopMotion = animateFeedback(indicator);
    }
  }
  const message = (value, result) => typeof value === 'function' ? value(result) : value;
  function report(state, text) {
    if (button && !button.isConnected) return;
    if (status?.isConnected) {
      status.dataset.state = state;
      status.textContent = text || '';
      if (text) animateFeedback(status);
    }
    if (text && state !== 'pending') notify(text);
  }
  if (status?.isConnected) { status.textContent = ''; delete status.dataset.state; }
  if (button) {
    actions.set(button, entry); button.disabled = true; button.setAttribute('aria-busy', 'true');
    delay = setTimeout(() => { mark('pending'); report('pending', message(pending)); }, 200);
  }
  entry.promise = (async () => {
    let ok = false;
    try {
      const value = await action();
      if (value === false) { report('idle', ''); return false; } // Superseded intent has no success feedback.
      ok = true;
      if (!button || button.isConnected) { mark('success'); report('success', message(success, value)); }
      return true;
    } catch (error) {
      if (!button || button.isConnected) { mark('error'); report('error', message(failure, error)); }
      return false;
    } finally {
      clearTimeout(delay); entry.pending = false;
      if (button) {
        button.disabled = false;
        if (busy === null) button.removeAttribute('aria-busy'); else button.setAttribute('aria-busy', busy);
        if (hadFocus && button.isConnected && document.activeElement === document.body) button.focus({ preventScroll: true });
      }
      if (ok || feedback) reset = setTimeout(() => entry.clear(), 1200);
      else entry.clear();
    }
  })();
  return entry.promise;
}
