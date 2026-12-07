// Named products describe algorithm output, independently of display and status.
import { operationDirections } from './operationMetadata.js';
import { inputBytes } from './inputContract.js';

const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const reserved = new Set(['out', 'files', '__proto__', 'prototype', 'constructor']);
const typedArrayPrototype = Object.getPrototypeOf(Uint8Array.prototype);
const typedGetters = Object.fromEntries(['buffer', 'byteOffset', 'byteLength'].map(key => [key, Object.getOwnPropertyDescriptor(typedArrayPrototype, key).get]));
const dataViewGetters = Object.fromEntries(['buffer', 'byteOffset', 'byteLength'].map(key => [key, Object.getOwnPropertyDescriptor(DataView.prototype, key).get]));
const bufferLength = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, 'byteLength').get;
function copyProductBytes(value) {
  let buffer, offset = 0, length;
  if (value instanceof ArrayBuffer) { buffer = value; length = bufferLength.call(value); }
  else if (ArrayBuffer.isView(value)) {
    let getters = typedGetters;
    try { buffer = getters.buffer.call(value); }
    catch { getters = dataViewGetters; buffer = getters.buffer.call(value); }
    offset = getters.byteOffset.call(value); length = getters.byteLength.call(value);
  } else return inputBytes(value);
  const source = new Uint8Array(buffer, offset, length), copied = new Uint8Array(length);
  copied.set(source); return copied;
}
const fail = message => { throw new TypeError('Operation outputs: ' + message); };
function property(value, key, required = false) {
  const descriptor = value && Object.getOwnPropertyDescriptor(value, key);
  if (!descriptor) {
    if (required || (value && key in value)) fail(key + ' must be an own data property');
    return undefined;
  }
  if (!own(descriptor, 'value') || !descriptor.enumerable) fail(key + ' must be enumerable data');
  return descriptor.value;
}
function jsonData(value, ancestors = new Set()) {
  if (value === null || ['string', 'boolean'].includes(typeof value) || (typeof value === 'number' && Number.isFinite(value))) return value;
  if (!value || typeof value !== 'object' || ancestors.has(value)) fail('expected finite JSON data without cycles');
  const array = Array.isArray(value);
  if (array ? Object.getPrototypeOf(value) !== Array.prototype : ![Object.prototype, null].includes(Object.getPrototypeOf(value))) fail('expected plain data');
  ancestors.add(value);
  const result = array ? [] : Object.create(null);
  if (array) {
    const length = Object.getOwnPropertyDescriptor(value, 'length').value;
    if (Reflect.ownKeys(value).length !== length + 1) fail('expected a dense array');
    for (let i = 0; i < length; i++) result.push(jsonData(property(value, String(i), true), ancestors));
  } else {
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== 'string' || ['__proto__', 'prototype', 'constructor'].includes(key)) fail('invalid JSON key');
      result[key] = jsonData(property(value, key, true), ancestors);
    }
  }
  ancestors.delete(value);
  return result;
}
function keys(value, allowed) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(key => !allowed.includes(key))) fail('unknown declaration field');
}

/** Copy the complete execution product before status, JSON rendering or worker
 * serialization can invoke an accessor. Exact byte views remain byte views. */
export function copyOperationProduct(value, ancestors = new Set()) {
  if (value == null || ['string', 'boolean', 'bigint'].includes(typeof value)) return value;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (value instanceof ArrayBuffer || ArrayBuffer.isView(value)) return copyProductBytes(value);
  if (!value || typeof value !== 'object' || ancestors.has(value)) fail('products must be finite data without cycles');
  const array = Array.isArray(value);
  if (array ? Object.getPrototypeOf(value) !== Array.prototype : ![Object.prototype, null].includes(Object.getPrototypeOf(value))) fail('products must use plain objects');
  ancestors.add(value);
  const result = array ? [] : Object.create(null);
  if (array) {
    const length = Object.getOwnPropertyDescriptor(value, 'length').value;
    if (Reflect.ownKeys(value).length !== length + 1) fail('product arrays must be dense');
    for (let index = 0; index < length; index++) result.push(copyOperationProduct(property(value, String(index), true), ancestors));
  } else {
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== 'string' || ['__proto__', 'prototype', 'constructor'].includes(key)) fail('invalid product key');
      result[key] = copyOperationProduct(property(value, key, true), ancestors);
    }
  }
  ancestors.delete(value);
  return result;
}

export function operationOutputDeclaration(op, { stub = false } = {}) {
  if (!op) return null;
  const raw = property(op, 'outputPorts');
  if (raw === undefined) return null;
  const spec = jsonData(raw);
  keys(spec, ['version', 'ports']);
  if (spec.version !== 1 || !Array.isArray(spec.ports) || !spec.ports.length) fail('expected version 1 and nonempty ports');
  const directions = stub ? jsonData(property(op, 'availableDirections', true)) : operationDirections(op);
  if (!directions.length) fail('output products require an executable direction');
  const used = new Set();
  for (const port of spec.ports) {
    keys(port, ['key', 'source', 'format', 'path', 'directions', 'optional', 'label', 'labelKey']);
    if (typeof port.key !== 'string' || !/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(port.key) || reserved.has(port.key) || used.has(port.key)) fail('invalid or duplicate port key');
    used.add(port.key);
    if (!['text', 'bytes', 'json', 'status'].includes(port.source)) fail('unknown product source');
    const formats = port.source === 'json' ? ['json', 'text'] : port.source === 'bytes' ? ['bytes'] : ['text'];
    if (!formats.includes(port.format)) fail('source and format disagree');
    if (own(port, 'optional') && typeof port.optional !== 'boolean') fail('optional must be boolean');
    for (const key of ['label', 'labelKey']) if (own(port, key) && (typeof port[key] !== 'string' || !port[key])) fail('invalid label');
    if (own(port, 'path') && (port.source !== 'json' || !Array.isArray(port.path) || !port.path.length || port.path.some(key =>
      !(typeof key === 'string' && key && !['__proto__', 'prototype', 'constructor'].includes(key)) && !(Number.isSafeInteger(key) && key >= 0)))) fail('invalid JSON path');
    if (own(port, 'directions') && (!Array.isArray(port.directions) || !port.directions.length || new Set(port.directions).size !== port.directions.length || port.directions.some(d => !directions.includes(d)))) fail('invalid output directions');
  }
  return spec;
}

export function operationOutputPorts(op, direction) {
  return (operationOutputDeclaration(op)?.ports || []).filter(port => !port.directions || port.directions.includes(direction));
}

// JSON ports intentionally carry serialized JSON text. A consumer must parse it
// explicitly; arbitrary objects are never silently flattened into bytes.
export function operationOutputValues(op, direction, result, state) {
  const values = Object.create(null);
  for (const port of operationOutputPorts(op, direction)) {
    let value;
    if (port.source === 'status') value = state.status;
    else if (port.source === 'text' && typeof result === 'string') value = result;
    else if (port.source === 'bytes' && (result instanceof ArrayBuffer || ArrayBuffer.isView(result))) value = result;
    else if (result && typeof result === 'object') value = property(result, port.source);
    for (const key of port.path || []) {
      if (value === undefined) break;
      value = value !== null && typeof value === 'object' ? property(value, key) : undefined;
    }
    if (value === undefined) {
      if (port.optional === true || state.status !== 'ok') continue;
      fail('required product missing: ' + port.key);
    }
    if (port.format === 'bytes') values[port.key] = { type: 'bytes', bytes: copyProductBytes(value) };
    else {
      if (port.format === 'json') value = JSON.stringify(jsonData(value));
      else if (port.source === 'json' && (value === null || typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value)))) value = String(value);
      if (typeof value !== 'string') fail('text product must be a string or scalar: ' + port.key);
      values[port.key] = { type: 'text', text: value };
    }
  }
  return values;
}
