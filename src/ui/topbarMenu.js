import { enterSurface, exitSurface, finishSurface } from './expressiveMotion.js';

// Compact, non-modal action disclosure for narrow viewports (<= 600px).
// Desktop (> 600px) keeps all topbar actions inline and interactive.
export function initTopbarMenu() {
  const toggle = document.getElementById("btnMoreActions");
  const actions = document.getElementById("topbarActions");
  if (!toggle || !actions) return;
  const media = matchMedia("(max-width: 600px)");

  let opened = false;
  let openSeq = 0;

  const syncAria = () => {
    if (media.matches) {
      toggle.setAttribute('aria-haspopup', 'dialog');
      actions.setAttribute('role', 'dialog');
      actions.setAttribute('aria-labelledby', toggle.id);
      actions.inert = !opened;
    } else {
      toggle.removeAttribute('aria-haspopup');
      actions.removeAttribute('role');
      actions.removeAttribute('aria-labelledby');
      actions.inert = false;
    }
  };
  syncAria();

  const close = (restoreFocus = false) => {
    if (!opened) return;
    opened = false;
    const seq = ++openSeq;
    toggle.setAttribute("aria-expanded", "false");
    if (media.matches) {
      exitSurface(actions, () => {
        if (seq !== openSeq || opened || !media.matches) return;
        actions.classList.remove('actions-open');
        actions.inert = true;
      });
      if (restoreFocus && toggle.isConnected) toggle.focus({ preventScroll: true });
    } else {
      actions.classList.remove('actions-open');
      actions.inert = false;
      finishSurface(actions);
    }
  };

  const open = () => {
    if (opened || !media.matches) return;
    openSeq++;
    finishSurface(actions);
    opened = true;
    actions.inert = false;
    actions.classList.add("actions-open");
    enterSurface(actions, -4, { anchor: toggle });
    toggle.setAttribute("aria-expanded", "true");
    actions.querySelector("button:not(:disabled), a[href]")?.focus({ preventScroll: true });
  };

  toggle.addEventListener("click", () => {
    if (opened) close(true);
    else open();
  });

  // Capture also observes actions whose existing handlers stop propagation.
  // Defer close via queueMicrotask so exitSurface's immediate inert=true never
  // swallows the clicked button/link's own event dispatch.
  actions.addEventListener("click", event => {
    const action = event.target.closest("button, a[href]");
    if (!action || !opened) return;
    // Anchored panels retain their visible anchor until dismissed.
    if (action.id === "btnLang" || action.id === "btnFont") return;
    const seq = openSeq;
    queueMicrotask(() => {
      if (seq !== openSeq || !opened) return;
      close(false);
    });
  }, true);

  document.addEventListener("pointerdown", event => {
    if (!opened) return;
    if (event.target.closest(".env-panel, .lang-menu")) return;
    if (!actions.contains(event.target) && !toggle.contains(event.target)) close();
  }, true);

  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !opened || event.defaultPrevented) return;
    if (document.querySelector('.env-panel, .lang-menu, [aria-modal="true"]')) return;
    event.preventDefault();
    close(true);
  });

  actions.addEventListener('keydown', event => {
    if (!media.matches || !opened) return;
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    const choices = [...actions.querySelectorAll('button:not(:disabled), a[href]')].filter(e => e.getClientRects().length);
    const index = choices.indexOf(document.activeElement);
    if (index < 0) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? choices.length - 1
      : (index + (event.key === 'ArrowDown' ? 1 : -1) + choices.length) % choices.length;
    choices[next]?.focus({ preventScroll: true });
  });

  document.addEventListener('focusin', event => {
    if (!opened) return;
    if (event.target.closest('.env-panel, .lang-menu, [aria-modal="true"]')) return;
    if (!actions.contains(event.target) && !toggle.contains(event.target)) close();
  });

  media.addEventListener("change", () => {
    const focused = document.activeElement;
    opened = false;
    openSeq++;
    toggle.setAttribute("aria-expanded", "false");
    actions.classList.remove('actions-open');
    finishSurface(actions);
    syncAria();
    if (media.matches && actions.contains(focused)) toggle.focus({ preventScroll: true });
    else if (!media.matches && focused === toggle) actions.querySelector("button:not(:disabled), a[href]")?.focus({ preventScroll: true });
  });

  window.addEventListener("hashchange", () => close(false));
}
