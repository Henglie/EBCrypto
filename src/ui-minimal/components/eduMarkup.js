// Native Markdown and MathML rendering. User text never becomes HTML.
let katexPromise;
const node = (tag, text) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = String(text); return n; };
export function safeReferenceUrl(value, { image = false } = {}) {
  if (typeof value !== 'string' || !value.trim() || /[\x00-\x20\x7f]/.test(value)) return null;
  try {
    const url = new URL(value, document.baseURI);
    if (image) return url.origin === location.origin && ['http:', 'https:', 'file:'].includes(url.protocol) ? url.href : null;
    return ['http:', 'https:'].includes(url.protocol) || (value.startsWith('#') && url.origin === location.origin) ? url.href : null;
  } catch { return null; }
}

function safeLink(text, href, depth) {
  const resolved = safeReferenceUrl(href);
  if (!resolved) return document.createTextNode(text);
  const a = node('a'); a.href = resolved; a.target = '_blank'; a.rel = 'noopener noreferrer';
  a.append(renderInlineRich(text, depth + 1)); return a;
}

function mathNode(tex, display = false) {
  const result = node(display ? 'div' : 'span');
  result.className = display ? 'min-math min-math-display' : 'min-math';
  result.dataset.tex = tex.trim(); result.dataset.display = display ? '1' : '0';
  result.setAttribute('aria-label', tex.trim());
  return result;
}

function unescapedIndex(source, marker, start) {
  for (let i = start; i < source.length; i++) {
    if (source[i] === '\\') { i++; continue; }
    if (source.startsWith(marker, i)) return i;
  }
  return -1;
}

function markdownLink(source, start) {
  const close = unescapedIndex(source, ']', start + 1);
  if (close < 0 || source[close + 1] !== '(') return null;
  let end = close + 2, depth = 1;
  for (; end < source.length; end++) {
    if (source[end] === '\\') { end++; continue; }
    if (source[end] === '(') depth++;
    else if (source[end] === ')' && --depth === 0) break;
  }
  if (depth !== 0) return null;
  return { label: source.slice(start + 1, close), href: source.slice(close + 2, end), end: end + 1 };
}

/** Code is consumed before math, including nested math inside strong/emphasis. */
export function renderInlineRich(value, depth = 0) {
  const result = document.createDocumentFragment(), source = String(value ?? '');
  if (depth > 8) { result.append(document.createTextNode(source)); return result; }
  let i = 0, plain = '';
  const flush = () => { if (plain) { result.append(document.createTextNode(plain)); plain = ''; } };
  while (i < source.length) {
    const ch = source[i];
    if (ch === '\\' && /[\\`*$\[\]()_]/.test(source[i + 1] || '')) { plain += source[i + 1]; i += 2; continue; }
    if (ch === '`') {
      const marker = /^`+/.exec(source.slice(i))[0], end = source.indexOf(marker, i + marker.length);
      if (end >= 0) { flush(); result.append(node('code', source.slice(i + marker.length, end))); i = end + marker.length; continue; }
    }
    if (ch === '<') {
      const codeTag = /^<code(?:\s+class="edu-code")?>([^<]*)<\/code>/i.exec(source.slice(i));
      if (codeTag) { flush(); result.append(node('code', codeTag[1])); i += codeTag[0].length; continue; }
    }
    if (ch === '$') {
      const marker = source.startsWith('$$', i) ? '$$' : '$', end = unescapedIndex(source, marker, i + marker.length);
      if (end > i + marker.length && !source.slice(i, end).includes('\n')) {
        flush(); result.append(mathNode(source.slice(i + marker.length, end), false)); i = end + marker.length; continue;
      }
    }
    if (source.startsWith('**', i) || source.startsWith('__', i)) {
      const marker = source.slice(i, i + 2), end = unescapedIndex(source, marker, i + 2);
      if (end > i + 2) { flush(); const strong = node('strong'); strong.append(renderInlineRich(source.slice(i + 2, end), depth + 1)); result.append(strong); i = end + 2; continue; }
    }
    if (ch === '*' && source[i + 1] !== '*') {
      const end = unescapedIndex(source, '*', i + 1);
      if (end > i + 1) { flush(); const em = node('em'); em.append(renderInlineRich(source.slice(i + 1, end), depth + 1)); result.append(em); i = end + 1; continue; }
    }
    if (ch === '[') {
      const link = markdownLink(source, i);
      if (link) { flush(); result.append(safeLink(link.label, link.href, depth)); i = link.end; continue; }
    }
    if (source.startsWith('https://', i) || source.startsWith('http://', i)) {
      const match = /^https?:\/\/[^\s<>`]+/.exec(source.slice(i));
      if (match) { const url = match[0].replace(/[.,;!?，。；！？]+$/, ''); flush(); const a = node('a', url); const safe = safeReferenceUrl(url); if (safe) { a.href = safe; a.target = '_blank'; a.rel = 'noopener noreferrer'; result.append(a); } else result.append(document.createTextNode(url)); i += url.length; continue; }
    }
    plain += ch; i++;
  }
  flush(); return result;
}

function splitTableRow(line) {
  const cells = []; let cell = '', code = false;
  for (const ch of line.trim().replace(/^\|/, '').replace(/\|$/, '')) {
    if (ch === '`') code = !code;
    if (ch === '|' && !code && !cell.endsWith('\\')) { cells.push(cell.trim()); cell = ''; } else cell += ch;
  }
  cells.push(cell.trim()); return cells;
}

export function renderMarkdownBlocks(host, value) {
  const source = Array.isArray(value) ? value.join('\n\n') : String(value ?? '');
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  let i = 0;
  const blockStart = line => /^\s*(?:`{3,}|~{3,}|\$\$|#{1,6}\s|[-*•]\s|\d+[.)]\s|>\s?)/.test(line);
  while (i < lines.length) {
    const line = lines[i]; if (!line.trim()) { i++; continue; }
    const fence = /^ {0,3}(`{3,}|~{3,})([^`]*)$/.exec(line);
    if (fence) {
      const marker = fence[1], close = new RegExp('^ {0,3}' + marker[0] + '{' + marker.length + ',}\\s*$');
      const content = []; i++;
      while (i < lines.length && !close.test(lines[i])) content.push(lines[i++]);
      if (i < lines.length) i++;
      const pre = node('pre'); pre.tabIndex = 0; pre.append(node('code', content.join('\n'))); host.append(pre); continue;
    }
    const math = /^\s*\$\$([\s\S]*?)\$\$\s*$/.exec(line);
    if (math) { host.append(mathNode(math[1], true)); i++; continue; }
    if (/^\s*\$\$\s*$/.test(line)) {
      let end = i + 1; while (end < lines.length && !/^\s*\$\$\s*$/.test(lines[end])) end++;
      if (end < lines.length) { host.append(mathNode(lines.slice(i + 1, end).join('\n'), true)); i = end + 1; continue; }
    }
    const heading = /^\s*(#{1,6})\s+(.+)$/.exec(line);
    if (heading) { const h = node('h' + Math.min(6, heading[1].length + 2)); h.append(renderInlineRich(heading[2])); host.append(h); i++; continue; }
    if (/^\s*>/.test(line)) { const parts = []; while (i < lines.length && /^\s*>/.test(lines[i])) parts.push(lines[i++].replace(/^\s*> ?/, '')); const block = node('blockquote'); renderMarkdownBlocks(block, parts.join('\n')); host.append(block); continue; }
    if (line.includes('|') && i + 1 < lines.length && /^\s*\|?\s*:?-+:?\s*\|[\s|:-]*$/.test(lines[i + 1])) {
      const headers = splitTableRow(line), table = node('table'), head = node('thead'), body = node('tbody'), row = node('tr');
      for (const value of headers) { const th = node('th'); th.append(renderInlineRich(value)); row.append(th); } head.append(row); i += 2;
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) { const tr = node('tr'); for (const value of splitTableRow(lines[i++])) { const td = node('td'); td.append(renderInlineRich(value)); tr.append(td); } body.append(tr); }
      table.append(head, body); const box = node('div'); box.className = 'min-table-wrap'; box.append(table); host.append(box); continue;
    }
    const firstItem = /^(\s*)([-*•]|\d+[.)])\s+(.+)$/.exec(line);
    if (firstItem) {
      const ordered = /^\d/.test(firstItem[2]), list = node(ordered ? 'ol' : 'ul');
      if (ordered) list.start = parseInt(firstItem[2], 10);
      while (i < lines.length) {
        const item = /^(\s*)([-*•]|\d+[.)])\s+(.+)$/.exec(lines[i]);
        if (!item || /^\d/.test(item[2]) !== ordered) break;
        const li = node('li'); li.append(renderInlineRich(item[3])); list.append(li); i++;
      }
      host.append(list); continue;
    }
    const p = node('p'), parts = [line]; i++;
    while (i < lines.length && lines[i].trim() && !blockStart(lines[i]) && !(lines[i].includes('|') && /^[\s|:-]+$/.test(lines[i + 1] || 'x'))) parts.push(lines[i++]);
    parts.forEach((part, index) => { if (index) p.append(node('br')); p.append(renderInlineRich(part)); }); host.append(p);
  }
}

function loadMathMLRenderer() {
  if (globalThis.katex?.renderToString) return Promise.resolve(globalThis.katex);
  if (!katexPromise) katexPromise = new Promise((resolve, reject) => {
    const script = node('script'); script.src = new URL('../../../public/vendor/katex/katex.min.js', import.meta.url).href; script.async = true;
    script.dataset.nativeMathml = 'true';
    script.onload = () => globalThis.katex?.renderToString ? resolve(globalThis.katex) : reject(new Error('Math renderer unavailable'));
    script.onerror = () => reject(new Error('Local math renderer could not be loaded'));
    document.head.append(script);
  });
  return katexPromise;
}

export async function renderNativeMath(container) {
  const nodes = [...container.querySelectorAll('.min-math[data-tex]:not([data-rendered])')];
  if (!nodes.length) return;
  let renderer; try { renderer = await loadMathMLRenderer(); } catch { /* Every formula receives an explicit error below. */ }
  for (const target of nodes) {
    const tex = target.dataset.tex.replace(/\\text\{`([^`]+)`\}/g, '\\texttt{$1}');
    try {
      if (!renderer) throw new Error('Local math renderer unavailable');
      if (tex.length > 32768) throw new Error('Formula exceeds the rendering limit');
      const markup = renderer.renderToString(tex, { output: 'mathml', displayMode: target.dataset.display === '1', throwOnError: true, trust: false, strict: false, maxExpand: 1000, maxSize: 20 });
      const template = node('template'); template.innerHTML = markup;
      const math = template.content.querySelector('math');
      if (!math || math.namespaceURI !== 'http://www.w3.org/1998/Math/MathML') throw new Error('MathML output is missing');
      target.replaceChildren(math); target.dataset.rendered = 'mathml';
    } catch (error) {
      target.classList.add('min-math-error'); target.setAttribute('aria-invalid', 'true'); target.title = String(error?.message || error);
      target.replaceChildren(node('code', target.dataset.tex)); target.dataset.rendered = 'error';
    }
  }
}
