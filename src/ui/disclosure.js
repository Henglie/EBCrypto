import { setDisclosure } from './expressiveMotion.js';

let sequence = 0;

/** In-flow disclosure: toggling never reparents content or commits form values. */
export function attachDisclosure(trigger, panel) {
  panel.id ||= `settings-disclosure-${++sequence}`;
  panel.hidden = true;
  panel.inert = true;
  panel.setAttribute('role', 'region');
  panel.setAttribute('aria-label', trigger.getAttribute('aria-label') || trigger.textContent);
  trigger.setAttribute('aria-controls', panel.id);
  trigger.setAttribute('aria-expanded', 'false');
  const setExpanded = expanded => {
    if (!expanded && panel.contains(document.activeElement)) trigger.focus({ preventScroll: true });
    trigger.setAttribute('aria-expanded', String(expanded));
    setDisclosure(panel, expanded);
  };
  trigger.addEventListener('click', () => setExpanded(trigger.getAttribute('aria-expanded') !== 'true'));
  panel.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    event.preventDefault(); event.stopPropagation();
    setExpanded(false);
  });
}
