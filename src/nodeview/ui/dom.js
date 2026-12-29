import { icon } from '../../ui/icons.js';
import { tNv } from '../core.js';
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'text') node.textContent = value;
    else if (key === 'class') node.className = value;
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
    else if (value !== false && value != null) node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children.flat()) if (child != null) node.append(child.nodeType ? child : document.createTextNode(String(child)));
  return node;
}
export function button(action, key, symbol, callback) {
  const glyph = el('span', { class: 'msym', 'aria-hidden': 'true' });
  if (symbol) glyph.innerHTML = icon(symbol);
  return el('button', { type: 'button', class: 'nv-tool-btn', 'data-nv-act': action, title: tNv(key), 'aria-label': tNv(key), onclick: callback },
    symbol ? glyph : null, el('span', { text: tNv(key) }));
}
export function labeled(key, control) {
  return el('label', { class: 'nv-field' }, el('span', { class: 'nv-field-label', text: tNv(key) }), control);
}
