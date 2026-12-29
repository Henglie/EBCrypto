// Two independent text operands. Legacy joined input remains an explicit route.
import { inputError } from './inputContract.js';

const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const fail = (code, message) => { throw inputError(code, message); };

export const TEXT_PAIR_FIELDS = Object.freeze(['A', 'B'].map(key => Object.freeze({
  key, label: `输入 ${key}`, labelKey: `ui.inputPair.${key}`,
  accepts: Object.freeze(['text']), fileImport: 'text', required: true, allowEmpty: true, rows: 5,
})));

/** Algorithm-owned migration for saved joined text and runnable examples.
 * An incomplete legacy input remains editable in A; no text is discarded. */
export function textPairLegacyFields(text, separator = /\r?\n/, join = '\n') {
  const pair = textPairInput(text, {}, separator, join) || [String(text), ''];
  return { A: pair[0], B: pair[1] };
}

export function textPairDelimiter(value = '\\n') {
  if (!value || value === '\\n') return /\r?\n/;
  return String(value).replace(/\\x([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\n/g, '\n').replace(/\\r/g, '\r').replace(/\\t/g, '\t');
}

/** A missing operand is different from an explicit empty string. New slots
 * preserve embedded newlines; only the legacy route uses a separator. */
export function textPairInput(text, params = {}, separator = /\r?\n/, join = '\n') {
  if (!own(params, 'fields')) {
    const parts = String(text).split(separator);
    return parts.length < 2 ? null : [parts[0], parts.slice(1).join(join)];
  }
  if (text !== '' || params.rawBytes != null) fail('INPUT_CONFLICT', 'Text pair fields cannot be combined with a primary input');
  const fields = params.fields;
  if (!fields || typeof fields !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(fields))) {
    fail('INPUT_FIELD_ADAPTER', 'Text pair fields must be a plain object');
  }
  if (Reflect.ownKeys(fields).some(key => key !== 'A' && key !== 'B')) fail('INPUT_FIELD_UNKNOWN', 'Expected only fields A and B');
  return ['A', 'B'].map(key => {
    const property = Object.getOwnPropertyDescriptor(fields, key);
    if (!property) fail('INPUT_FIELD_MISSING', `Missing field ${key}`);
    if (!own(property, 'value')) fail('INPUT_FIELD_ADAPTER', 'Text fields must contain data');
    const slot = property.value;
    if (typeof slot === 'string') return slot;
    if (!slot || slot.kind !== 'text' || typeof slot.value !== 'string' || (own(slot, 'encoding') && slot.encoding !== 'utf8')) {
      fail('INPUT_FIELD_ADAPTER', `Field ${key} requires literal UTF-8 text`);
    }
    return slot.value;
  });
}
