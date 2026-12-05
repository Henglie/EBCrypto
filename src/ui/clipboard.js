/** User-triggered clipboard write. Success means the browser accepted the text.
 * Legacy copying preserves the existing selection and focus on both outcomes. */
export async function writeClipboardText(text) {
  const value = String(text ?? '');
  if (globalThis.navigator?.clipboard?.writeText) {
    try { await navigator.clipboard.writeText(value); return true; } catch { /* Try the browser's legacy copy action. */ }
  }
  if (typeof document === 'undefined') throw new Error('clipboard-unavailable');
  const focused = document.activeElement, selection = document.getSelection();
  const ranges = selection ? Array.from({ length: selection.rangeCount }, (_, i) => selection.getRangeAt(i).cloneRange()) : [];
  const inputSelection = focused && typeof focused.selectionStart === 'number'
    ? [focused.selectionStart, focused.selectionEnd, focused.selectionDirection] : null;
  const field = document.createElement('textarea');
  field.value = value; field.readOnly = true;
  field.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0';
  document.body.append(field);
  let copied = false;
  try { field.select(); copied = document.execCommand?.('copy') === true; }
  finally {
    field.remove();
    if (focused?.isConnected) focused.focus({ preventScroll: true });
    if (selection) {
      selection.removeAllRanges();
      for (const range of ranges) if (range.startContainer.isConnected && range.endContainer.isConnected) selection.addRange(range);
    }
    if (inputSelection && focused?.isConnected) focused.setSelectionRange(...inputSelection);
  }
  if (!copied) throw new Error('clipboard-unavailable');
  return true;
}
