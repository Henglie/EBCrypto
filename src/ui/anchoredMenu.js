import { enterSurface, exitSurface } from './expressiveMotion.js';

let sequence = 0;

/** A menu owns its presentation and focus; item callbacks own application values.
 * Portaling the surface keeps it outside segmented/scroll-container clipping. */
export function attachAnchoredMenu(trigger, menu, { role = 'menu', initialFocus = null } = {}) {
  let expanded = false, frame = 0, disposed = false, openUp = false;
  menu.id ||= `control-menu-${++sequence}`;
  menu.hidden = true;
  menu.setAttribute('role', role);
  menu.setAttribute('aria-label', trigger.getAttribute('aria-label') || trigger.title || trigger.textContent);
  trigger.setAttribute('aria-haspopup', role === 'menu' ? 'menu' : 'dialog');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', menu.id);
  trigger.setAttribute('data-menu-button', '');
  const items = () => [...menu.querySelectorAll('[role^="menuitem"]')].filter(node => !node.disabled && !node.hidden);
  function position() {
    frame = 0;
    if (!expanded) return;
    const anchor = trigger.getBoundingClientRect();
    if (!trigger.isConnected || trigger.disabled || !anchor.width || !anchor.height || anchor.bottom < 0 || anchor.top > innerHeight) { close(); return; }
    menu.dir = getComputedStyle(trigger).direction;
    const chromeTop = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--desktop-chrome-h')) || 0;
    const below = innerHeight - anchor.bottom - 12, above = anchor.top - chromeTop - 12;
    const naturalHeight = Math.min(menu.scrollHeight, 720);
    const up = below < Math.min(naturalHeight, 280) && above > below;
    openUp = up;
    menu.style.maxHeight = `${Math.max(44, Math.min(naturalHeight, up ? above : below))}px`;
    menu.style.maxWidth = `${Math.max(0, innerWidth - 16)}px`;
    const box = menu.getBoundingClientRect();
    const left = menu.dir === 'rtl' ? anchor.left : anchor.right - box.width;
    menu.style.left = `${Math.max(8, Math.min(innerWidth - box.width - 8, left))}px`;
    menu.style.top = `${Math.max(chromeTop + 8, up ? anchor.top - box.height - 4 : anchor.bottom + 4)}px`;
    menu.style.transformOrigin = `${up ? 'bottom' : 'top'} ${menu.dir === 'rtl' ? 'left' : 'right'}`;
  }
  const schedule = event => {
    if (event && menu.contains(event.target)) return;
    if (!frame) frame = requestAnimationFrame(position);
  };
  const outside = event => { if (!trigger.contains(event.target) && !menu.contains(event.target)) close(); };
  const route = () => close();
  const removal = new MutationObserver(() => { if (!trigger.isConnected || trigger.disabled) close(); });
  function listen(on) {
    const method = on ? 'addEventListener' : 'removeEventListener';
    document[method]('pointerdown', outside, true);
    window[method]('scroll', schedule, true);
    window[method]('resize', schedule);
    window[method]('hashchange', route);
    window[method]('popstate', route);
    if (on) {
      removal.observe(document.body, { childList: true, subtree: true });
      removal.observe(trigger, { attributes: true, attributeFilter: ['disabled'] });
    }
    else { removal.disconnect(); cancelAnimationFrame(frame); frame = 0; }
  }
  function open(edge = 'selected') {
    if (disposed || trigger.disabled || !trigger.isConnected) return;
    const wasExpanded = expanded;
    expanded = true;
    trigger.setAttribute('aria-expanded', 'true');
    menu.hidden = false;
    if (!menu.isConnected) document.body.append(menu);
    position();
    if (!expanded) return;
    enterSurface(menu, openUp ? 5 : -5, { anchor: trigger, duration: 190 });
    if (!wasExpanded) listen(true);
    if (role === 'menu') {
      const choices = items();
      for (const item of choices) item.tabIndex = -1;
      const selected = choices.find(item => item.getAttribute('aria-checked') === 'true' || item.classList.contains('on'));
      (edge === 'last' ? choices.at(-1) : edge === 'first' ? choices[0] : selected || choices[0])?.focus({ preventScroll: true });
    } else {
      const focusTarget = typeof initialFocus === 'function' ? initialFocus(menu) : initialFocus;
      focusTarget?.focus?.({ preventScroll: true });
    }
  }
  function close(restoreFocus = false) {
    if (!expanded) return;
    expanded = false;
    trigger.setAttribute('aria-expanded', 'false');
    listen(false);
    exitSurface(menu, () => { menu.hidden = true; menu.remove(); }, openUp ? 4 : -4, { scale: 0.97, duration: 120 });
    if (restoreFocus && trigger.isConnected && !trigger.disabled) trigger.focus({ preventScroll: true });
  }
  const toggle = event => { event.stopPropagation(); expanded ? close() : open(); };
  const triggerKeys = event => {
    if (!['ArrowDown', 'ArrowUp', 'Escape'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'Escape') close(true);
    else open(event.key === 'ArrowUp' ? 'last' : 'first');
  };
  const menuKeys = event => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(true); return; }
    if (event.key === 'Tab') { close(true); return; }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const choices = items(), index = choices.indexOf(document.activeElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? choices.length - 1
      : (index + (event.key === 'ArrowDown' ? 1 : -1) + choices.length) % choices.length;
    choices[next]?.focus({ preventScroll: true });
  };
  const select = event => { if (event.target.closest('[role^="menuitem"]')) close(true); };
  trigger.addEventListener('click', toggle);
  trigger.addEventListener('keydown', triggerKeys);
  menu.addEventListener('keydown', menuKeys);
  menu.addEventListener('click', select);
  return { open, close, get expanded() { return expanded; }, destroy() {
    disposed = true; expanded = false; listen(false);
    trigger.setAttribute('aria-expanded', 'false');
    trigger.removeEventListener('click', toggle); trigger.removeEventListener('keydown', triggerKeys);
    menu.removeEventListener('keydown', menuKeys); menu.removeEventListener('click', select);
    menu.remove(); exitSurface(menu); // Detached completion cancels any old timeline immediately.
  } };
}
