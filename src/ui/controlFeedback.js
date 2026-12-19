import { enterSurface, exitSurface, animateFeedback } from './expressiveMotion.js';
import { icon } from './icons.js';

let toastNode = null, toastTimer = 0;
const actions = new WeakMap();

/** One live notification; a new message retargets the current surface. The
 * reading interval is independent of motion cadence and reduced motion. */
export function showToast(message, { duration = 2000 } = {}) {
  clearTimeout(toastTimer);
  if (!toastNode?.isConnected) {
    toastNode = document.createElement('div');
    toastNode.className = 'toast';
    toastNode.setAttribute('role', 'status');
    toastNode.setAttribute('aria-live', 'polite');
    toastNode.setAttribute('aria-atomic', 'true');
    document.body.append(toastNode);
  }
  const node = toastNode;
  node.textContent = String(message ?? '');
  enterSurface(node, 10, { duration: 185, scale: 0.965 });
  toastTimer = setTimeout(() => {
    exitSurface(node, () => { node.remove(); if (toastNode === node) toastNode = null; }, 6, { duration: 125, scale: 0.975 });
  }, duration);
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
