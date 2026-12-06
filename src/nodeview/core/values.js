// Lossless JSON transport for graph parameter values and selected files.
const TAG = '$nodeValue';
const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
export function encodeValues(value, seen = new Set()) {
  if (value instanceof ArrayBuffer) value = new Uint8Array(value);
  if (ArrayBuffer.isView(value)) return { [TAG]: 'bytes', value: Array.from(new Uint8Array(value.buffer, value.byteOffset, value.byteLength)) };
  if (typeof value === 'bigint') return { [TAG]: 'bigint', value: String(value) };
  if (value == null || typeof value !== 'object') {
    if (typeof value === 'number' && !Number.isFinite(value)) throw new Error('Non-finite graph value');
    if (typeof value === 'function' || typeof value === 'symbol') throw new Error('Graph values must be serializable');
    return value;
  }
  if (seen.has(value)) throw new Error('Cyclic graph value');
  seen.add(value);
  let result;
  if (Array.isArray(value)) result = value.map(v => encodeValues(v, seen));
  else {
    const entries = Object.entries(value).map(([key, v]) => [key, encodeValues(v, seen)]);
    result = own(value, TAG) ? { [TAG]: 'object', value: entries } : Object.fromEntries(entries);
  }
  seen.delete(value);
  return result;
}
export function decodeValues(value, depth = 0) {
  if (depth > 100) throw new Error('Graph value nesting exceeds 100 levels');
  if (value == null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(v => decodeValues(v, depth + 1));
  if (own(value, TAG)) {
    if (Object.keys(value).length !== 2 || !own(value, 'value')) throw new Error('Invalid graph value envelope');
    if (value[TAG] === 'bytes') {
      if (!Array.isArray(value.value) || value.value.some(v => !Number.isInteger(v) || v < 0 || v > 255)) throw new Error('Invalid byte value');
      return Uint8Array.from(value.value);
    }
    if (value[TAG] === 'bigint' && /^-?\d+$/.test(value.value)) return BigInt(value.value);
    if (value[TAG] === 'object' && Array.isArray(value.value)) return Object.fromEntries(value.value.map(([k,v]) => [k, decodeValues(v, depth + 1)]));
    throw new Error('Unknown graph value envelope');
  }
  return Object.fromEntries(Object.entries(value).map(([k,v]) => [k, decodeValues(v, depth + 1)]));
}
export const cloneValue = value => typeof structuredClone === 'function' ? structuredClone(value) : decodeValues(encodeValues(value));
