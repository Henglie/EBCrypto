// Explicit independent operands. Configuration and legacy APIs stay separate.
import { inputBytes, inputError } from './inputContract.js';
import { decodeUtf8Lossless } from './bytesIo.js';

const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const fail = (code, message) => { throw inputError(code, message); };
function data(value, key, required = false) {
  const property = value && Object.getOwnPropertyDescriptor(value, key);
  if (!property) {
    if (required || (value && key in value)) fail('INPUT_FIELD_MISSING', `Missing own field ${key}`);
    return undefined;
  }
  if (!property.enumerable || !own(property, 'value')) fail('INPUT_FIELD_ADAPTER', 'Operand properties must contain data');
  return property.value;
}
function textOf(value, key) {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) {
    fail('INPUT_FIELD_ADAPTER', `Field ${key} must contain text or UTF-8 bytes`);
  }
  const kind = data(value, 'kind', true), content = data(value, 'value', true);
  if (kind === 'text' && typeof content === 'string') {
    if (own(value, 'encoding') && data(value, 'encoding') !== 'utf8') fail('INPUT_FIELD_ADAPTER', `Field ${key} must contain literal UTF-8 text`);
    return content;
  }
  if (kind === 'bytes') {
    const decoded = decodeUtf8Lossless(inputBytes(content));
    if (!decoded.ok) fail('INPUT_FIELD_ENCODING', `Field ${key} is not valid UTF-8`);
    return decoded.text;
  }
  fail('INPUT_FIELD_ADAPTER', `Field ${key} must contain text or UTF-8 bytes`);
}

/** Return null for the unchanged legacy invocation. Named fields cannot be
 * combined with a second primary input, unknown operands or conflicting aliases. */
export function namedTextFields(input, params = {}, keys) {
  if (!own(params, 'fields')) return null;
  if (input !== '' || params.rawBytes != null) fail('INPUT_CONFLICT', 'Named fields cannot be combined with a primary input');
  const fields = data(params, 'fields', true);
  if (!fields || typeof fields !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(fields))) fail('INPUT_FIELD_ADAPTER', 'Named fields must be a plain object');
  if (Reflect.ownKeys(fields).some(key => typeof key !== 'string' || !keys.includes(key))) fail('INPUT_FIELD_UNKNOWN', 'Unknown named operand');
  return Object.fromEntries(keys.map(key => {
    const value = textOf(data(fields, key, true), key);
    const legacy = data(params, key);
    if (legacy != null && legacy !== '' && String(legacy) !== value) fail('INPUT_CONFLICT', `Field ${key} conflicts with the legacy parameter`);
    return [key, value];
  }));
}

/** Adapters for operations whose earlier API used named configuration keys. */
export function namedTextParams(input, params = {}, keys) {
  const fields = namedTextFields(input, params, keys);
  if (!fields) return params;
  const result = { ...params, ...fields };
  delete result.fields;
  return result;
}

export function legacyParameterFields(_input, params = {}, keys) {
  return Object.fromEntries(keys.map(key => [key, params[key] == null ? '' : String(params[key])]));
}

export function namedOperand(key, label, extra = {}) {
  return { key, label, accepts: ['text', 'bytes'], fileImport: 'text', required: true, allowEmpty: false, rows: 3, ...extra };
}
