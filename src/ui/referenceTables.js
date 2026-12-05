import { t, getLocale } from '../i18n/index.js';

const localized = (value, fallback) => typeof value === 'string' ? value : value?.[getLocale()] || value?.en || value?.zh || fallback;

// Static reference material uses native document/table behavior and no motion.
export function renderReferenceTable(host, op) {
  const spec = op.referenceTable;
  if (!spec || !Array.isArray(spec.rows) || !Array.isArray(spec.columns)) throw new Error('Reference table data is missing');
  const root = document.createElement('section'); root.className = 'edu-card reference-table-page';
  const title = document.createElement('h2'); title.textContent = localized(spec.title, op.name);
  const note = document.createElement('p'); note.textContent = t('ui.reference.note');
  const wrap = document.createElement('div'); wrap.className = 'edu-rich-block'; wrap.style.overflowX = 'auto';
  const table = document.createElement('table'), caption = document.createElement('caption');
  caption.textContent = localized(spec.caption, op.desc || op.name); table.append(caption);
  const thead = document.createElement('thead'), heading = document.createElement('tr');
  for (const column of spec.columns) { const th = document.createElement('th'); th.scope = 'col'; th.textContent = typeof column === 'string' ? column : column[getLocale()] || column.en || column.zh; heading.append(th); }
  thead.append(heading); table.append(thead);
  const body = document.createElement('tbody');
  for (const row of spec.rows) { const tr = document.createElement('tr'); for (const value of row) { const td = document.createElement('td'); td.textContent = String(value ?? ''); tr.append(td); } body.append(tr); }
  table.append(body); wrap.append(table); root.append(title, note, wrap); host.append(root);
}

