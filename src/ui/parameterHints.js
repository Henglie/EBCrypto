let hintSequence = 0;

/** Complete labels and placeholders remain available without widening a field.
 * Only descriptor text is exposed; an input's value is never copied to a hint. */
export function attachParameterHints(wrap, input, { label = '', hint = '' } = {}) {
  const full = String(label || ''), extra = typeof hint === 'string' ? hint : '';
  const labels = [...wrap.querySelectorAll('label')].filter(node => node.htmlFor === input?.id && !node.classList.contains('switch'));
  let short = full;
  if (full.length > 28) {
    const start = full.search(/[（(]/);
    if (start > 0 && start < 24) short = full.slice(0, start).trim();
  }
  for (const node of labels) {
    node.textContent = short;
    node.classList.add('parameter-label');
    node.title = [full, extra].filter(Boolean).join('\n');
  }
  if (!input) return;
  const existingTitle = input.dataset.baseTitle ?? input.title ?? '';
  const details = [...new Set([full !== short ? full : '', extra, input.getAttribute('placeholder') || '', existingTitle].filter(Boolean))];
  const baseText = details.join('\n');
  input.dataset.baseTitle = baseText;
  const update = () => {
    const option = input.tagName === 'SELECT' ? input.selectedOptions[0]?.textContent : '';
    const size = input.dataset.paramSize || '';
    input.title = [...new Set([size, ...details, option].filter(Boolean))].join('\n');
  };
  update();
  if (input.tagName === 'SELECT') input.addEventListener('change', update);
  if (details.length) {
    const description = document.createElement('span'); description.id = 'parameter-hint-' + (++hintSequence);
    description.className = 'parameter-hint'; description.textContent = details.join('\n'); wrap.append(description);
    input.setAttribute('aria-describedby', [input.getAttribute('aria-describedby'), description.id].filter(Boolean).join(' '));
  }
}
