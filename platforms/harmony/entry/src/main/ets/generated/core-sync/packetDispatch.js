/* Instance-local declarative packet decoder dispatch. No UI, I/O or mutable global registry. */
const STAGES = new Set(['container', 'link', 'network', 'transport', 'application']);
const MAX_ENTRIES = 256;

/** Build an immutable dispatch table from trusted decoder declarations.
 * A declaration is {id, stage, keys?, matches?, decode, authority}.
 * Keyed stages allow exactly one decoder per key; ordered application probes are first-success.
 * Callback code must already be trusted by the caller; this is not an import or sandbox API.
 */
export function createPacketDispatch(declarations) {
  if (!Array.isArray(declarations) || declarations.length > MAX_ENTRIES) throw new TypeError('Packet declarations must be an array of at most 256 entries');
  const ids = new Set(), keyed = new Map(), probes = new Map(), catalog = [];
  for (const entry of declarations) {
    if (!entry || !/^[a-z][a-z0-9.-]{0,79}$/.test(entry.id) || ids.has(entry.id)) throw new TypeError('Invalid or duplicate packet decoder id');
    if (!STAGES.has(entry.stage) || typeof entry.decode !== 'function' || typeof entry.authority !== 'string' || !entry.authority.trim()) throw new TypeError(`Invalid packet decoder: ${entry.id}`);
    ids.add(entry.id);
    if (entry.keys != null && (!Array.isArray(entry.keys) || !entry.keys.length || entry.keys.length > MAX_ENTRIES)) throw new TypeError(`Invalid decoder keys: ${entry.id}`);
    const keys = entry.keys == null ? null : [...entry.keys];
    if (!keys && typeof entry.matches !== 'function') throw new TypeError(`Decoder needs keys or a predicate: ${entry.id}`);
    const record = Object.freeze({ id: entry.id, stage: entry.stage, keys: keys && Object.freeze(keys), matches: entry.matches, decode: entry.decode, authority: entry.authority });
    if (keys) {
      const table = keyed.get(entry.stage) || new Map();
      for (const key of keys) {
        if (!((typeof key === 'number' && Number.isSafeInteger(key) && key >= 0) || (typeof key === 'string' && key.length > 0 && key.length <= 80))) throw new TypeError(`Invalid decoder key: ${entry.id}`);
        if (table.has(key)) throw new TypeError(`Duplicate ${entry.stage} decoder key: ${key}`);
        table.set(key, record);
      }
      keyed.set(entry.stage, table);
    } else {
      const table = probes.get(entry.stage) || [];
      table.push(record); probes.set(entry.stage, table);
    }
    catalog.push(Object.freeze({ id: record.id, stage: record.stage, keys: record.keys, authority: record.authority }));
  }
  return Object.freeze({
    catalog: Object.freeze(catalog),
    decode(stage, key, bytes, context = {}) {
      if (!STAGES.has(stage)) throw new TypeError('Unknown packet stage');
      const record = keyed.get(stage)?.get(key);
      return record ? record.decode(bytes, context) : null;
    },
    probe(stage, bytes, context = {}) {
      if (!STAGES.has(stage)) throw new TypeError('Unknown packet stage');
      for (const record of probes.get(stage) || []) {
        if (!record.matches(bytes, context)) continue;
        const result = record.decode(bytes, context);
        if (result && result.ok !== false) return result;
      }
      return null;
    },
  });
}
