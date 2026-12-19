// A gesture claims only its own axis. Callers own their visual state and close path.
export function bindSwipeDismiss(zone, { axis, direction, allowed, hold, move, release, threshold }) {
  const doc = zone.ownerDocument;
  let drag, suppressUntil = 0;
  const coordinate = (e, key) => key === 'x' ? e.clientX : e.clientY;
  const cross = axis === 'x' ? 'y' : 'x';
  function down(e) {
    if (drag || e.button !== 0 || e.isPrimary === false || !allowed()) return;
    suppressUntil = 0;
    if (e.target.closest?.('button, input, select, textarea, label, [contenteditable], [data-no-swipe]')) return;
    drag = { id: e.pointerId, from: coordinate(e, axis), cross: coordinate(e, cross), samples: [] };
    doc.addEventListener('pointermove', update, true);
    doc.addEventListener('pointerup', end, true);
    doc.addEventListener('pointercancel', end, true);
  }
  function update(e) {
    if (drag?.id !== e.pointerId) return;
    if (!allowed() || !zone.isConnected) { cancel(); return; }
    const d = (coordinate(e, axis) - drag.from) * direction();
    if (!drag.claimed) {
      const other = Math.abs(coordinate(e, cross) - drag.cross);
      if (other > 8 && other >= Math.abs(d)) { clear(); return; }
      if (d < 8 || d < other * 1.25) return;
      drag.claimed = true;
      drag.start = hold();
      try { zone.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
    }
    drag.current = Math.max(0, drag.start + d);
    const now = e.timeStamp;
    drag.samples.push({ d, now });
    drag.samples = drag.samples.filter(s => now - s.now <= 100).slice(-12);
    move(drag.current);
    if (e.type === 'pointermove' && e.pointerType === 'mouse' && e.cancelable) e.preventDefault();
  }
  function clear() {
    const prev = drag; drag = null;
    doc.removeEventListener('pointermove', update, true);
    doc.removeEventListener('pointerup', end, true);
    doc.removeEventListener('pointercancel', end, true);
    if (prev && zone.hasPointerCapture?.(prev.id)) zone.releasePointerCapture(prev.id);
    return prev;
  }
  function end(e) {
    if (drag?.id !== e.pointerId) return;
    if (e.type !== 'pointerup' || !allowed()) { cancel(); return; }
    if (drag.claimed) update(e);
    const prev = clear();
    if (!prev?.claimed) return;
    suppressUntil = performance.now() + 450;
    const first = prev.samples[0], last = prev.samples.at(-1);
    const velocity = first && last && last.now > first.now
      ? Math.max(-2200, Math.min(2200, 1000 * (last.d - first.d) / (last.now - first.now))) : 0;
    release(prev.current >= threshold() || (prev.current > 14 && velocity > 540), velocity);
  }
  function cancel(settle = true) {
    if (clear()?.claimed) {
      suppressUntil = performance.now() + 450;
      if (settle) release(false, 0);
    }
  }
  function click(e) {
    // Keyboard and a new pointer press still activate normally.
    if (e.detail && performance.now() < suppressUntil) { e.preventDefault(); e.stopImmediatePropagation(); }
  }
  function reset(e) { if (e.type === 'blur' || e.target === zone) cancel(); }
  zone.addEventListener('pointerdown', down);
  zone.addEventListener('lostpointercapture', reset);
  zone.addEventListener('click', click, true);
  doc.defaultView.addEventListener('blur', reset);
  return { cancel, dispose() {
    cancel(false);
    zone.removeEventListener('pointerdown', down);
    zone.removeEventListener('lostpointercapture', reset);
    zone.removeEventListener('click', click, true);
    doc.defaultView.removeEventListener('blur', reset);
  } };
}
