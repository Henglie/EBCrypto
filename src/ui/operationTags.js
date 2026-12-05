import { operationTags, operationMetadata } from '../core/operationMetadata.js';
import { CATEGORIES, FAMILY_NAMES } from '../core/registry.js';
import { t } from '../i18n/index.js';

const normalize = value => String(value || '').normalize('NFKC').toLowerCase();

export function operationTagItems(op, params = {}) {
  return operationTags(op, params).map(id => {
    const split = id.indexOf(':'), axis = id.slice(0, split), value = id.slice(split + 1);
    const key = axis === 'category' ? 'cat.' + value
      : axis === 'family' ? 'fam.name.' + value
      : axis === 'verb' ? (value === 'verify' && operationMetadata(op, params).actionKind === 'proof' ? 'ui.action.verifyProof' : 'ui.action.' + value)
      : 'tag.' + id;
    const translated = t(key);
    const label = translated !== key ? translated
      : axis === 'family' ? FAMILY_NAMES[value] || value
      : axis === 'category' ? CATEGORIES.find(cat => cat.id === value)?.name || value : value;
    return { id, label, terms: [id, value, label].map(normalize) };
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

export function renderOperationTags(op, params = {}) {
  const row = document.createElement('div');
  row.className = 'operation-tags'; row.dataset.opTags = op.id;
  row.setAttribute('aria-label', t('ui.tags.label'));
  updateOperationTags(row, op, params);
  return row;
}

export function updateOperationTags(row, op, params = {}) {
  if (!row) return;
  const items = operationTagItems(op, params), identity = JSON.stringify(items.map(({id,label}) => [id,label]));
  if (row.__tagIdentity === identity) return;
  row.__tagIdentity = identity;
  row.replaceChildren(...items.map(item => {
    const tag = document.createElement('span'); tag.className = 'operation-tag';
    tag.dataset.tag = item.id; tag.title = item.id; tag.textContent = '#' + item.label;
    return tag;
  }));
}
