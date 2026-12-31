import { operationMetadata, operationVerbLabelKey } from '../engine/domains/registry.js';
import { CATEGORIES, FAMILY_NAMES } from '../engine/domains/registry.js';
import { t } from '../i18n/index.js';

const NON_ASCII_RE = /[^\x00-\x7f]/;
const normalize = value => {
  const text = String(value || '');
  if (!text) return '';
  return NON_ASCII_RE.test(text) ? text.normalize('NFKC').toLowerCase() : text.toLowerCase();
};

export function operationTagItems(op, params = {}) {
  const metadata = operationMetadata(op, params);
  const actionKind = metadata.actionKind;
  return metadata.classificationTags.map(id => {
    const split = id.indexOf(':'), axis = id.slice(0, split), value = id.slice(split + 1);
    const key = axis === 'category' ? 'cat.' + value
      : axis === 'family' ? 'fam.name.' + value
      : axis === 'verb' ? operationVerbLabelKey(value, actionKind)
      : 'tag.' + id;
    const translated = t(key);
    const label = translated !== key ? translated
      : axis === 'family' ? FAMILY_NAMES[value] || value
      : axis === 'category' ? CATEGORIES.find(cat => cat.id === value)?.name || value : value;
    return { id, label, terms: [normalize(id), normalize(value), normalize(label)] };
  });
}

/** Hash terms are classification filters; remaining words retain normal search.
 * Canonical namespace tokens match exactly. Human labels allow partial names. */
export function splitTagQuery(query) {
  const tags = [];
  const text = String(query || '').replace(/(^|\s)#([^\s#]+)/g, (_match, space, term) => {
    tags.push(normalize(term)); return space;
  }).trim();
  return { tags, text };
}

export function matchesTagQuery(items, tags) {
  return tags.every(term => items.some(item => term.includes(':')
    ? item.terms[0] === term : item.terms.some(value => value.includes(term))));
}

export function navigateToTagFilter(tagId, event = null) {
  if (!tagId || typeof window === 'undefined') return;
  const canonical = String(tagId).replace(/^#/, '');
  const token = '#' + canonical;
  const append = !!(event && (event.shiftKey || event.ctrlKey || event.metaKey));
  if (typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
    const ev = new CustomEvent('henglie:tag-filter', {
      cancelable: true,
      detail: { tag: canonical, token, append },
    });
    if (!window.dispatchEvent(ev)) return;
  }
  const nextHash = '#/all?q=' + encodeURIComponent(token);
  if (window.location && window.location.hash !== nextHash) {
    window.location.hash = nextHash;
  }
}

function bindTagInteraction(row) {
  if (row.__tagInteractive) return;
  row.__tagInteractive = true;
  const activate = (tagEl, event) => {
    const id = tagEl?.dataset?.tag;
    if (!id) return;
    event.preventDefault();
    event.stopPropagation();
    const item = { id, label: (tagEl.textContent || '').replace(/^#/, '') };
    if (typeof row.__onTagClick === 'function') {
      row.__onTagClick(item, event);
      return;
    }
    navigateToTagFilter(id, event);
  };
  row.addEventListener('click', event => {
    const tagEl = event.target?.closest?.('.operation-tag[data-tag]');
    if (tagEl && row.contains(tagEl)) activate(tagEl, event);
  });
  row.addEventListener('keydown', event => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const tagEl = event.target?.closest?.('.operation-tag[data-tag]');
    if (tagEl && row.contains(tagEl)) activate(tagEl, event);
  });
}

export function renderOperationTags(op, params = {}, options = {}) {
  const row = document.createElement('div');
  row.className = 'operation-tags'; row.dataset.opTags = op.id;
  row.setAttribute('aria-label', t('ui.tags.label'));
  updateOperationTags(row, op, params, options);
  return row;
}

export function updateOperationTags(row, op, params = {}, options = {}) {
  if (!row) return;
  if (options && typeof options.onTagClick === 'function') row.__onTagClick = options.onTagClick;
  bindTagInteraction(row);
  const allItems = operationTagItems(op, params);
  const seenLabels = new Set();
  const items = [];
  for (const item of allItems) {
    const key = normalize(item.label);
    if (seenLabels.has(key)) continue;
    seenLabels.add(key);
    items.push(item);
  }
  const identity = JSON.stringify(items.map(({id,label}) => [id,label]));
  if (row.__tagIdentity === identity) return;
  row.__tagIdentity = identity;
  row.replaceChildren(...items.map(item => {
    const tag = document.createElement('span'); tag.className = 'operation-tag';
    tag.dataset.tag = item.id; tag.title = '#' + item.id; tag.textContent = '#' + item.label;
    tag.setAttribute('role', 'button');
    tag.tabIndex = 0;
    tag.style.cursor = 'pointer';
    return tag;
  }));
}
