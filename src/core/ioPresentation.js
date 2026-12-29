// Presentation is separate from algorithm actions and input/output payloads.
// Declarations are finite data beside the operation, never guessed from labels.
import { operationDirections, readPublicParameterDomain, readOwnParameterValue } from './operationMetadata.js';

export const COMMON_IO_VIEWS = Object.freeze(['text', 'hex', 'base64', 'escaped']);
const EXTRA_VIEWS = ['bits', 'base32'];
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
function property(object, key, required = false) {
  const d = object && Object.getOwnPropertyDescriptor(object, key);
  if (!d) {
    if (required || (object && key in object)) throw new TypeError(`I/O presentation requires an own ${key}`);
    return undefined;
  }
  if (!own(d, 'value') || !d.enumerable) throw new TypeError(`I/O presentation ${key} must be data`);
  return d.value;
}
function copyData(value, seen = new Set()) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))) return value;
  if (!value || typeof value !== 'object' || seen.has(value)) throw new TypeError('I/O presentation must be finite JSON data');
  const array = Array.isArray(value);
  if (array ? Object.getPrototypeOf(value) !== Array.prototype : ![Object.prototype, null].includes(Object.getPrototypeOf(value))) throw new TypeError('I/O presentation must use plain data');
  seen.add(value);
  const result = array ? [] : Object.create(null);
  if (array) {
    const n = Object.getOwnPropertyDescriptor(value, 'length').value;
    if (Reflect.ownKeys(value).length !== n + 1) throw new TypeError('I/O presentation arrays must be dense');
    for (let i = 0; i < n; i++) result.push(copyData(property(value, String(i), true), seen));
  } else for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== 'string') throw new TypeError('I/O presentation keys must be strings');
    result[key] = copyData(property(value, key, true), seen);
  }
  seen.delete(value);
  return result;
}
function keys(value, allowed) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(k => !allowed.includes(k))) throw new TypeError('Unknown I/O presentation field');
}

export function ioPresentationDeclaration(op, { stub = false } = {}) {
  if (!op) return null;
  const raw = property(op, 'ioPresentation');
  if (raw === undefined) return null;
  const spec = copyData(raw);
  keys(spec, ['version', 'input', 'output']);
  if (spec.version !== 1 || (!spec.input && !spec.output)) throw new TypeError('Unsupported I/O presentation declaration');
  const directions = stub ? copyData(property(op, 'availableDirections', true)) : operationDirections(op);
  for (const scope of ['input', 'output']) {
    if (!own(spec, scope)) continue;
    keys(spec[scope], ['encode', 'decode', 'run']);
    if (!Object.keys(spec[scope]).length) throw new TypeError('Empty I/O presentation directions');
    for (const [direction, rule] of Object.entries(spec[scope])) {
      if (!directions.includes(direction)) throw new TypeError('I/O presentation direction has no operation');
      keys(rule, ['owner', 'defaultView', 'parameter', 'values', 'extraViews']);
      if (!['view', 'operation'].includes(rule.owner)) throw new TypeError('Unknown I/O presentation owner');
      const extra = rule.extraViews ?? [];
      if (!Array.isArray(extra) || new Set(extra).size !== extra.length || extra.some(v => !EXTRA_VIEWS.includes(v))) throw new TypeError('Unsupported local I/O view');
      const views = [...COMMON_IO_VIEWS, ...extra];
      if (!views.includes(rule.defaultView)) throw new TypeError('I/O default view is not available');
      if (rule.owner === 'operation') {
        if (rule.defaultView !== 'text' || extra.length || own(rule, 'values') || !rule.parameter) throw new TypeError('Operation-owned parsing must retain literal text');
      } else if (scope === 'input' && property(op, 'acceptsBytes') !== true) throw new TypeError('View-owned input requires a byte channel');
      if (own(rule, 'parameter')) {
        if (typeof rule.parameter !== 'string' || !rule.parameter) throw new TypeError('Invalid I/O presentation parameter');
        const { values } = readPublicParameterDomain(op, rule.parameter);
        if (rule.owner === 'view') {
          if (values.some(v => typeof v !== 'string')) throw new TypeError('I/O parameter choices must be strings');
          keys(rule.values, values);
          if (Object.keys(rule.values).length !== values.length || values.some(v => !own(rule.values, v) || !views.includes(rule.values[v]))) throw new TypeError('I/O mapping must cover every parameter choice');
        }
      } else if (own(rule, 'values')) throw new TypeError('I/O mapping requires a parameter');
    }
  }
  return spec;
}

export function ioPresentationRule(op, scope, direction, params = {}) {
  const rule = ioPresentationDeclaration(op)?.[scope]?.[direction];
  if (!rule) return null;
  let defaultView = rule.defaultView;
  if (rule.owner === 'view' && rule.parameter) {
    const { defaultValue } = readPublicParameterDomain(op, rule.parameter);
    const value = readOwnParameterValue(op, params, rule.parameter, defaultValue);
    if (typeof value !== 'string' || !own(rule.values, value)) throw new TypeError(`Unsupported ${rule.parameter} representation`);
    defaultView = rule.values[value];
  }
  return { ...rule, defaultView, extraViews: [...(rule.extraViews || [])] };
}

export function ioPresentationExtraViews(op, scope) {
  const rules = ioPresentationDeclaration(op)?.[scope];
  return [...new Set(Object.values(rules || {}).flatMap(rule => rule.extraViews || []))];
}

/** null leaves a legacy operation's presentation unchanged. A declared
 * operation hides a format parameter only when its actual views own it in
 * every direction that references it; internal/key encodings stay editable. */
export function ioParameterViewOwned(op, parameter) {
  const declaration = ioPresentationDeclaration(op);
  if (!declaration) return null;
  const rules = ['input', 'output'].flatMap(scope => Object.values(declaration[scope] || {}))
    .filter(rule => rule.parameter === parameter);
  return rules.length > 0 && rules.every(rule => rule.owner === 'view');
}
