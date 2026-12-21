/** Shared OP editor shell: heading and tools sit inside the editor's border. */
export function createIoEditorFrame(title, tools, body) {
  const frame = document.createElement('div'); frame.className = 'io-editor-frame';
  const head = document.createElement('div'); head.className = 'io-pane-head';
  const label = document.createElement('span'); label.className = 'io-pane-title'; label.textContent = title;
  head.append(label, tools);
  frame.append(head, body);
  // Custom visual inputs need spacing below the shared, in-flow heading.
  syncIoEditorFrame(body);
  return frame;
}

/** Widget mount owners call this after a synchronous or lazy editor mount. */
export function syncIoEditorFrame(body) {
  body.closest?.('.io-editor-frame')?.classList.toggle('io-editor-has-widget',
    !!body.querySelector?.('.visual-contract-panel, .operation-symbol-input, .game-input-editor, [data-game-editor], .feedback-history, .feedback-history-editor'));
}
