/** Declarative operation semantics. This module never runs an operation, reads
 * user content or imports presentation/storage. Execution keeps encode/decode/run. */
export const OP_METADATA_VERSION = 1;
export const ACTION_KINDS = Object.freeze(['codec', 'cipher', 'signature', 'proof', 'hash', 'derive', 'generate', 'analyze', 'identify', 'attack', 'compare', 'transform']);
export const ACTION_VERBS = Object.freeze(['encode', 'decode', 'run', 'encrypt', 'decrypt', 'sign', 'verify', 'issue', 'parse', 'parseVerify',
  'construct', 'inspect', 'hash', 'hashAll', 'derive', 'generate', 'generateKeyPair', 'generateBytes', 'generateIntegers', 'compare', 'extract', 'identify', 'analyze', 'attack', 'convert',
  'calculate', 'split', 'recover', 'embed', 'simulate', 'prove']);
const DIRECTIONS = ['encode', 'decode', 'run'];
const METADATA_KEYS = ['metadataVersion', 'actionKind', 'actionVerbs', 'actionDefault', 'actionModes', 'tags'];
const SNAPSHOT_TOP_KEYS = ['metadataVersion', 'actionKind', 'actionVerbs', 'actionDefault', 'actionModes', 'tags', 'params', 'cryptoTags', '__stub', 'availableDirections'];
const ACTION_KIND_SET = new Set(ACTION_KINDS);
const ACTION_VERB_SET = new Set(ACTION_VERBS);
const DIRECTION_SET = new Set(DIRECTIONS);
const MODE_KEY_SET = new Set(['when', 'verbs', 'actionKind']);
const TAG_TOKEN_RE = /^(domain|purpose|scope|data|math):[a-z0-9]+(?:-[a-z0-9]+)*$/;
const gopd = Object.getOwnPropertyDescriptor;
const gpo = Object.getPrototypeOf;
const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const object = value => !!value && (typeof value === 'object' || typeof value === 'function');
const plain = value => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = gpo(value);
  return proto === Object.prototype || proto === null;
};
const scalar = value => {
  const type = typeof value;
  return type === 'string' || type === 'boolean' || (type === 'number' && Number.isFinite(value));
};
const fail = (op, message) => {
  const id = object(op) ? gopd(op, 'id')?.value : undefined;
  throw new TypeError(`Operation metadata ${typeof id === 'string' ? id : '(unknown)'}: ${message}`);
};

// Read the descriptor before its value. Inherited or hidden schema fields cannot
// supply defaults, condition keys or executable accessors. Parameter labels and
// unrelated legacy callbacks are deliberately outside this data boundary.
function dataProperty(op, value, key, required = false) {
  const descriptor = object(value) ? gopd(value, key) : undefined;
  if (!descriptor) {
    if (required || (object(value) && key in value)) fail(op, `${String(key)} must be an own data property`);
    return undefined;
  }
  if (!own(descriptor, 'value') || !descriptor.enumerable) fail(op, `${String(key)} must be an enumerable data property`);
  return descriptor.value;
}

// Arrays are JSON carriers, not extension points for map/find/entries/iterator.
// Copy indices only after checking their descriptors; never invoke array methods
// obtained from a declaration supplied by a caller.
function dataArray(op, value, label) {
  if (!Array.isArray(value) || gpo(value) !== Array.prototype) fail(op, `${label} must be a plain dense array`);
  const length = gopd(value, 'length').value;
  if (Reflect.ownKeys(value).length !== length + 1) fail(op, `${label} cannot contain extra or hidden properties`);
  const result = [];
  for (let index = 0; index < length; index++) result.push(dataProperty(op, value, String(index), true));
  return result;
}

function dataOnly(op, value, seen = new Set()) {
  if (value === null || scalar(value)) return;
  if ((!plain(value) && !Array.isArray(value)) || seen.has(value)) fail(op, 'declarations must contain finite JSON data without cycles');
  seen.add(value);
  if (Array.isArray(value)) {
    for (const item of dataArray(op, value, 'declaration array')) dataOnly(op, item, seen);
  } else {
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== 'string') fail(op, 'declarations cannot contain symbol properties');
      dataOnly(op, dataProperty(op, value, key, true), seen);
    }
  }
  seen.delete(value);
}

function parameterIndex(op, rawParams) {
  const params = new Map();
  if (rawParams === undefined) return params;
  for (const param of dataArray(op, rawParams, 'params')) {
    const key = dataProperty(op, param, 'key', true);
    if (typeof key !== 'string' || !key || params.has(key)) fail(op, 'parameter keys must be unique nonempty own strings');
    params.set(key, param);
  }
  return params;
}

function choiceValue(op, choice) {
  if (scalar(choice)) return choice;
  if (!choice || typeof choice !== 'object' || Array.isArray(choice)) fail(op, 'mode choices must be scalar values or value records');
  for (const key of Reflect.ownKeys(choice)) {
    if (typeof key !== 'string') fail(op, 'mode choice records cannot contain symbol properties');
    const descriptor = gopd(choice, key);
    if (!descriptor.enumerable) fail(op, 'mode choice records cannot contain hidden properties');
    // Translation labels remain presentation-owned and may use getters.
    if (key !== 'label' && key !== 'labelKey') dataOnly(op, dataProperty(op, choice, key, true));
  }
  return dataProperty(op, choice, 'value', true);
}

function publicParameterDomain(op, key, params) {
  const param = params.get(key);
  if (!param) fail(op, `condition cannot read missing parameter ${key}`);
  const sensitive = dataProperty(op, param, 'sensitive');
  const type = dataProperty(op, param, 'type', true);
  const defaultValue = dataProperty(op, param, 'default');
  const options = dataProperty(op, param, 'options');
  if (sensitive !== undefined && typeof sensitive !== 'boolean') fail(op, 'sensitive must be a boolean data property');
  if (sensitive === true) fail(op, `condition cannot read sensitive parameter ${key}`);
  if (type !== 'bool' && type !== 'select') fail(op, `condition requires a finite parameter ${key}`);
  const choices = options === undefined ? [] : dataArray(op, options, 'mode options').map(choice => choiceValue(op, choice));
  const values = type === 'bool' ? [false, true] : choices;
  const hasDefault = own(param, 'default');
  if (!values.length || values.some(choice => !scalar(choice)) || new Set(values).size !== values.length
    || (hasDefault && (!scalar(defaultValue) || !values.includes(defaultValue)))) fail(op, `settings for ${key} must be finite JSON scalar choices`);
  return { values, defaultValue, hasDefault };
}

/** Shared data-only finite-domain boundary for action modes and editor policies.
 * The operation need not declare action metadata. Labels and unrelated callback
 * parameters are not read; all parameter keys are checked before lookup. */
export function readPublicParameterDomain(op, key) {
  if (typeof key !== 'string' || !key) fail(op, 'parameter key must be a nonempty string');
  return publicParameterDomain(op, key, parameterIndex(op, dataProperty(op, op, 'params', true)));
}

/** Missing is distinct from every explicit value, including false, zero, empty
 * text and undefined. Inherited values are rejected without executing getters. */
export function readOwnParameterValue(op, values, key, fallback) {
  const value = dataProperty(op, values, key);
  return own(values, key) ? value : fallback;
}

function directionData(op, asStub = false) {
  if (!op) return [];
  const stub = dataProperty(op, op, '__stub') === true || asStub;
  const availableValue = stub ? dataProperty(op, op, 'availableDirections') : undefined;
  const available = availableValue === undefined ? [] : dataArray(op, availableValue, 'stub directions');
  return DIRECTIONS.filter(direction => {
    // Computational entry points are not evaluated while inspecting metadata.
    let target = op;
    while (object(target)) {
      const property = gopd(target, direction);
      if (property) {
        if (!own(property, 'value')) fail(op, 'execution directions cannot be supplied by accessors');
        return typeof property.value === 'function' || (stub && available.includes(direction));
      }
      target = gpo(target);
    }
    return stub && available.includes(direction);
  });
}

export function operationDirections(op) {
  return directionData(op);
}

function validateVerbs(op, verbs, directions, complete) {
  if (!plain(verbs) || !Object.keys(verbs).length) fail(op, 'actionVerbs must be a nonempty plain object');
  for (const [direction, verb] of Object.entries(verbs)) {
    if (!directions.includes(direction)) fail(op, `unsupported execution direction ${direction}`);
    if (!ACTION_VERB_SET.has(verb)) fail(op, `unknown action verb ${verb}`);
  }
  if (complete && directions.some(direction => !own(verbs, direction))) fail(op, 'every available execution direction needs an explicit verb');
}

function inspectMetadata(op, { stub = false, registration = false } = {}) {
  const metadata = Object.create(null);
  const seen = new Set();
  for (const key of METADATA_KEYS) if (key in op) {
    metadata[key] = dataProperty(op, op, key, true);
    dataOnly(op, metadata[key], seen);
  }
  const rawParams = dataProperty(op, op, 'params');
  const params = registration || own(metadata, 'actionModes') ? parameterIndex(op, rawParams) : null;
  const cryptoTags = dataProperty(op, op, 'cryptoTags');
  if (cryptoTags !== undefined) { dataArray(op, cryptoTags, 'cryptoTags'); dataOnly(op, cryptoTags, seen); }
  if (!Object.keys(metadata).length) return { metadata, params, directions: directionData(op, stub) };
  if (metadata.metadataVersion !== OP_METADATA_VERSION) fail(op, 'unsupported metadataVersion');
  if (stub || dataProperty(op, op, '__stub') === true) {
    const directions = dataArray(op, dataProperty(op, op, 'availableDirections', true), 'stub directions');
    if (!directions.length || new Set(directions).size !== directions.length || directions.some(direction => !DIRECTION_SET.has(direction))) fail(op, 'stub directions must be a unique execution-direction array');
  }
  const directions = directionData(op, stub);
  const conditional = own(metadata, 'actionDefault');
  if (conditional && (metadata.actionDefault !== 'unreviewed' || own(metadata, 'actionKind') || own(metadata, 'actionVerbs'))) {
    fail(op, 'actionDefault must be unreviewed and cannot coexist with base actions');
  }
  if (conditional && (!own(metadata, 'actionModes') || !Array.isArray(metadata.actionModes) || !metadata.actionModes.length)) {
    fail(op, 'an unreviewed default requires complete categorical action modes');
  }
  if (own(metadata, 'actionKind')) {
    if (!ACTION_KIND_SET.has(metadata.actionKind)) fail(op, 'unknown actionKind');
    validateVerbs(op, metadata.actionVerbs, directions, true);
  } else if (own(metadata, 'actionVerbs') || (!conditional && own(metadata, 'actionModes'))) fail(op, 'actions require an explicit actionKind or unreviewed default');
  if (own(metadata, 'tags')) {
    const tags = dataArray(op, metadata.tags, 'tags');
    if (new Set(tags).size !== tags.length || tags.some(tag => typeof tag !== 'string' || !TAG_TOKEN_RE.test(tag))) fail(op, 'tags must be unique, namespaced semantic tokens');
  }
  if (!own(metadata, 'actionModes')) return { metadata, params, directions };
  const modes = dataArray(op, metadata.actionModes, 'actionModes');
  for (let index = 0; index < modes.length; index++) {
    const mode = modes[index];
    if (!plain(mode) || Object.keys(mode).some(key => !MODE_KEY_SET.has(key))) fail(op, 'invalid action mode');
    const when = dataProperty(op, mode, 'when', true), verbs = dataProperty(op, mode, 'verbs', true);
    dataProperty(op, mode, 'actionKind');
    if (!plain(when) || !Object.keys(when).length) fail(op, 'mode requires exact categorical conditions');
    if (conditional && !own(mode, 'actionKind')) fail(op, 'conditional action modes require an explicit actionKind');
    if (own(mode, 'actionKind') && !ACTION_KIND_SET.has(mode.actionKind)) fail(op, 'unknown mode actionKind');
    validateVerbs(op, verbs, directions, conditional);
    for (const [key, value] of Object.entries(when)) {
      const { values } = publicParameterDomain(op, key, params);
      if (!scalar(value)) fail(op, `mode settings for ${key} must be finite JSON scalar choices`);
      if (!values.includes(value)) fail(op, `mode condition is outside declared choices for ${key}`);
    }
    for (let previousIndex = 0; previousIndex < index; previousIndex++) {
      const previous = modes[previousIndex];
      const keys = Object.keys(when).filter(key => own(previous.when, key));
      if (!keys.some(key => previous.when[key] !== when[key])) fail(op, 'actionModes overlap; each configuration must resolve unambiguously');
    }
  }
  return { metadata, params, directions };
}

// Read-only descriptor-verified cache for repeated metadata queries.
// Registration validation always runs uncached; any in-place property mutation,
// accessor substitution, extra array/object key or prototype change invalidates
// the entry without executing getters.
const _inspectCache = new WeakMap();

function snapScalarArray(arr) {
  if (!Array.isArray(arr)) return null;
  const values = [];
  for (let i = 0; i < arr.length; i++) {
    const v = arr[i];
    if (v !== null && !scalar(v)) return null;
    values.push(v);
  }
  return values;
}

function verifyScalarArray(arr, snap) {
  if (!Array.isArray(arr) || gpo(arr) !== Array.prototype || arr.length !== snap.length) return false;
  if (Object.isFrozen(arr)) return true;
  if (Reflect.ownKeys(arr).length !== snap.length + 1) return false;
  for (let i = 0; i < snap.length; i++) {
    const d = gopd(arr, i);
    if (!d || !own(d, 'value') || !d.enumerable || !Object.is(d.value, snap[i])) return false;
  }
  return true;
}

function snapScalarRecord(obj) {
  if (!plain(obj)) return null;
  const keys = Reflect.ownKeys(obj);
  const vals = [];
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (typeof k !== 'string') return null;
    const v = obj[k];
    if (v !== null && !scalar(v)) return null;
    vals.push(v);
  }
  return { proto: gpo(obj), keys, vals };
}

function verifyScalarRecord(obj, snap) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj) || gpo(obj) !== snap.proto) return false;
  if (Object.isFrozen(obj)) return true;
  if (Reflect.ownKeys(obj).length !== snap.keys.length) return false;
  for (let i = 0; i < snap.keys.length; i++) {
    const d = gopd(obj, snap.keys[i]);
    if (!d || !own(d, 'value') || !d.enumerable || !Object.is(d.value, snap.vals[i])) return false;
  }
  return true;
}

function snapPropSlot(obj, key) {
  const d = gopd(obj, key);
  return d ? { has: true, value: d.value } : { has: false, value: undefined };
}

function verifyPropSlot(obj, key, slot) {
  const d = gopd(obj, key);
  if (slot.has) return !!d && own(d, 'value') && d.enumerable && Object.is(d.value, slot.value);
  return !d && !(key in obj);
}

function snapChoiceItem(choice) {
  if (scalar(choice)) return { kind: 'scalar', value: choice };
  if (!choice || typeof choice !== 'object' || Array.isArray(choice)) return null;
  const keys = Reflect.ownKeys(choice);
  const dataEntries = [];
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (typeof k !== 'string') return null;
    if (k === 'label' || k === 'labelKey') continue;
    const d = gopd(choice, k);
    if (!d || !own(d, 'value') || !d.enumerable) return null;
    if (d.value !== null && !scalar(d.value)) return null;
    dataEntries.push([k, d.value]);
  }
  return { kind: 'record', ref: choice, keyCount: keys.length, dataEntries };
}

function verifyChoiceItem(choice, snap) {
  if (snap.kind === 'scalar') return Object.is(choice, snap.value);
  if (choice !== snap.ref || !choice || typeof choice !== 'object' || Array.isArray(choice)) return false;
  const keys = Reflect.ownKeys(choice);
  if (keys.length !== snap.keyCount) return false;
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (typeof k !== 'string') return false;
    const d = gopd(choice, k);
    if (!d || !d.enumerable) return false;
  }
  for (let i = 0; i < snap.dataEntries.length; i++) {
    const [k, expected] = snap.dataEntries[i];
    const d = gopd(choice, k);
    if (!d || !own(d, 'value') || !d.enumerable || !Object.is(d.value, expected)) return false;
  }
  return true;
}

function snapModesAndParams(op, checked) {
  const rawParams = gopd(op, 'params')?.value;
  if (!Array.isArray(rawParams)) return null;
  const usedKeys = new Set();
  const modeSnaps = [];
  const rawModes = checked.metadata.actionModes;
  for (let i = 0; i < rawModes.length; i++) {
    const mode = rawModes[i];
    const whenSnap = snapScalarRecord(mode.when);
    const verbsSnap = snapScalarRecord(mode.verbs);
    if (!whenSnap || !verbsSnap) return null;
    for (const k of whenSnap.keys) usedKeys.add(k);
    modeSnaps.push({
      ref: mode,
      proto: gpo(mode),
      keyCount: Reflect.ownKeys(mode).length,
      whenRef: mode.when,
      whenSnap,
      verbsRef: mode.verbs,
      verbsSnap,
      actionKindSlot: snapPropSlot(mode, 'actionKind'),
    });
  }
  const paramSnaps = [];
  for (let i = 0; i < rawParams.length; i++) {
    const param = rawParams[i];
    const key = gopd(param, 'key').value;
    let domain = null;
    if (usedKeys.has(key)) {
      const optSlot = snapPropSlot(param, 'options');
      let optItems = null;
      if (optSlot.has && optSlot.value !== undefined) {
        if (!Array.isArray(optSlot.value)) return null;
        optItems = [];
        for (let j = 0; j < optSlot.value.length; j++) {
          const itemSnap = snapChoiceItem(optSlot.value[j]);
          if (!itemSnap) return null;
          optItems.push(itemSnap);
        }
      }
      domain = {
        sensitiveSlot: snapPropSlot(param, 'sensitive'),
        typeSlot: snapPropSlot(param, 'type'),
        defaultSlot: snapPropSlot(param, 'default'),
        optionsSlot: optSlot,
        optItems,
      };
    }
    paramSnaps.push({ ref: param, key, domain });
  }
  return { modeSnaps, paramSnaps };
}

function verifyModesAndParams(op, snap) {
  const rawParams = gopd(op, 'params')?.value;
  const paramSnaps = snap.paramSnaps;
  if (!Array.isArray(rawParams) || gpo(rawParams) !== Array.prototype || rawParams.length !== paramSnaps.length) return false;
  if (!Object.isFrozen(rawParams) && Reflect.ownKeys(rawParams).length !== paramSnaps.length + 1) return false;
  for (let i = 0; i < paramSnaps.length; i++) {
    const ps = paramSnaps[i];
    const pd = gopd(rawParams, i);
    if (!pd || !own(pd, 'value') || !pd.enumerable || pd.value !== ps.ref) return false;
    const param = ps.ref;
    const kd = gopd(param, 'key');
    if (!kd || !own(kd, 'value') || !kd.enumerable || kd.value !== ps.key) return false;
    if (ps.domain) {
      const dom = ps.domain;
      if (!verifyPropSlot(param, 'sensitive', dom.sensitiveSlot)) return false;
      if (!verifyPropSlot(param, 'type', dom.typeSlot)) return false;
      if (!verifyPropSlot(param, 'default', dom.defaultSlot)) return false;
      if (!verifyPropSlot(param, 'options', dom.optionsSlot)) return false;
      if (dom.optItems) {
        const opts = dom.optionsSlot.value;
        if (!Array.isArray(opts) || gpo(opts) !== Array.prototype || opts.length !== dom.optItems.length) return false;
        if (!Object.isFrozen(opts) && Reflect.ownKeys(opts).length !== dom.optItems.length + 1) return false;
        for (let j = 0; j < dom.optItems.length; j++) {
          const od = gopd(opts, j);
          if (!od || !own(od, 'value') || !od.enumerable || !verifyChoiceItem(od.value, dom.optItems[j])) return false;
        }
      }
    }
  }
  const rawModes = gopd(op, 'actionModes')?.value;
  const modeSnaps = snap.modeSnaps;
  if (!Array.isArray(rawModes) || gpo(rawModes) !== Array.prototype || rawModes.length !== modeSnaps.length) return false;
  if (!Object.isFrozen(rawModes) && Reflect.ownKeys(rawModes).length !== modeSnaps.length + 1) return false;
  for (let i = 0; i < modeSnaps.length; i++) {
    const ms = modeSnaps[i];
    const md = gopd(rawModes, i);
    if (!md || !own(md, 'value') || !md.enumerable || md.value !== ms.ref) return false;
    const mode = ms.ref;
    if (gpo(mode) !== ms.proto) return false;
    if (!Object.isFrozen(mode) && Reflect.ownKeys(mode).length !== ms.keyCount) return false;
    const wd = gopd(mode, 'when');
    if (!wd || !own(wd, 'value') || !wd.enumerable || wd.value !== ms.whenRef) return false;
    const vd = gopd(mode, 'verbs');
    if (!vd || !own(vd, 'value') || !vd.enumerable || vd.value !== ms.verbsRef) return false;
    if (!verifyPropSlot(mode, 'actionKind', ms.actionKindSlot)) return false;
    if (!verifyScalarRecord(ms.whenRef, ms.whenSnap)) return false;
    if (!verifyScalarRecord(ms.verbsRef, ms.verbsSnap)) return false;
  }
  return true;
}

function buildClassificationTags(cat, family, actionKind, reviewed, directions, verbs, tags) {
  const out = [];
  const seen = new Set();
  const push = tag => { if (!seen.has(tag)) { seen.add(tag); out.push(tag); } };
  if (cat) push(`category:${cat}`);
  if (family) push(`family:${family}`);
  if (actionKind) push(`action:${actionKind}`);
  if (reviewed) for (let i = 0; i < directions.length; i++) push(`verb:${verbs[directions[i]]}`);
  for (let i = 0; i < tags.length; i++) push(tags[i]);
  return out;
}

function buildCacheEntry(op, checked) {
  const proto = gpo(op);
  if (proto !== Object.prototype && proto !== null) return null;
  const topSlots = SNAPSHOT_TOP_KEYS.map(key => snapPropSlot(op, key));
  const dirSlots = DIRECTIONS.map(dir => {
    const d = gopd(op, dir);
    return d ? { has: true, isFn: typeof d.value === 'function' } : { has: false, isFn: false };
  });
  const declaration = checked.metadata;
  const tagsSnap = own(declaration, 'tags') ? snapScalarArray(declaration.tags) : null;
  if (own(declaration, 'tags') && !tagsSnap) return null;
  const cryptoVal = gopd(op, 'cryptoTags')?.value;
  const cryptoTagsSnap = cryptoVal !== undefined ? snapScalarArray(cryptoVal) : null;
  if (cryptoVal !== undefined && !cryptoTagsSnap) return null;
  const isStub = gopd(op, '__stub')?.value === true;
  const availVal = isStub ? gopd(op, 'availableDirections')?.value : undefined;
  const stubDirsSnap = availVal !== undefined ? snapScalarArray(availVal) : null;
  if (availVal !== undefined && !stubDirsSnap) return null;
  const verbsSnap = own(declaration, 'actionVerbs') ? snapScalarRecord(declaration.actionVerbs) : null;
  if (own(declaration, 'actionVerbs') && !verbsSnap) return null;
  const hasModes = own(declaration, 'actionModes');
  const modesSnap = hasModes ? snapModesAndParams(op, checked) : null;
  if (hasModes && !modesSnap) return null;

  const baseReviewed = own(declaration, 'actionKind') && own(declaration, 'actionVerbs');
  const baseTags = [...new Set([...(cryptoVal || []), ...(declaration.tags || [])])];
  const baseActionKind = baseReviewed ? declaration.actionKind : null;
  const baseActions = checked.directions.map(direction => ({ direction, verb: baseReviewed ? declaration.actionVerbs[direction] : null }));
  const compiledModes = hasModes
    ? declaration.actionModes.map(entry => ({
        when: Object.entries(entry.when).map(([key, expected]) => [key, expected, gopd(checked.params.get(key), 'default')?.value]),
        verbs: entry.verbs,
        actionKind: entry.actionKind,
      }))
    : null;

  return {
    proto,
    topSlots,
    dirSlots,
    tagsSnap,
    cryptoTagsSnap,
    stubDirsSnap,
    verbsSnap,
    hasModes,
    modesSnap,
    checked,
    baseReviewed,
    baseTags,
    baseActionKind,
    baseActions,
    compiledModes,
    baseCat: undefined,
    baseFamily: undefined,
    baseClassificationTags: null,
  };
}

function isCacheEntryValid(op, entry) {
  if (gpo(op) !== entry.proto) return false;
  for (let i = 0; i < SNAPSHOT_TOP_KEYS.length; i++) {
    if (!verifyPropSlot(op, SNAPSHOT_TOP_KEYS[i], entry.topSlots[i])) return false;
  }
  for (let i = 0; i < 3; i++) {
    const dir = DIRECTIONS[i];
    const slot = entry.dirSlots[i];
    const d = gopd(op, dir);
    if (slot.has) {
      if (!d || !own(d, 'value') || (typeof d.value === 'function') !== slot.isFn) return false;
    } else if (d || (dir in op)) {
      return false;
    }
  }
  if (entry.tagsSnap && !verifyScalarArray(entry.topSlots[5].value, entry.tagsSnap)) return false;
  if (entry.cryptoTagsSnap && !verifyScalarArray(entry.topSlots[7].value, entry.cryptoTagsSnap)) return false;
  if (entry.stubDirsSnap && !verifyScalarArray(entry.topSlots[9].value, entry.stubDirsSnap)) return false;
  if (entry.verbsSnap && !verifyScalarRecord(entry.topSlots[2].value, entry.verbsSnap)) return false;
  if (entry.hasModes && !verifyModesAndParams(op, entry.modesSnap)) return false;
  return true;
}

function inspectMetadataCached(op) {
  if (!op || typeof op !== 'object') {
    return { checked: inspectMetadata(op), entry: null };
  }
  const cached = _inspectCache.get(op);
  if (cached && isCacheEntryValid(op, cached)) {
    return { checked: cached.checked, entry: cached };
  }
  const checked = inspectMetadata(op);
  const entry = buildCacheEntry(op, checked);
  if (entry) _inspectCache.set(op, entry);
  else if (cached) _inspectCache.delete(op);
  return { checked, entry };
}

/** Validate before registration copies or changes a descriptor. The stub option
 * inspects a raw lazy declaration before registry supplies its __stub marker. */
export function validateOperationMetadata(op, { stub = false } = {}) {
  inspectMetadata(op, { stub, registration: true });
}

/** Resolve labels from public categorical settings, never from names, key
 * presence, secret values, descriptions or algorithm function text. */
export function operationMetadata(op, params = {}) {
  if (!op) {
    return {
      schemaVersion: OP_METADATA_VERSION,
      status: 'unreviewed',
      actionKind: null,
      actions: [],
      tags: [],
      classificationTags: [],
      category: null,
      family: null,
    };
  }
  const { checked, entry } = inspectMetadataCached(op);
  const cat = op.cat || null;
  const family = op.family || null;
  if (entry && !entry.hasModes) {
    if (entry.baseCat !== cat || entry.baseFamily !== family || !entry.baseClassificationTags) {
      entry.baseCat = cat;
      entry.baseFamily = family;
      entry.baseClassificationTags = buildClassificationTags(
        cat, family, entry.baseActionKind, entry.baseReviewed,
        checked.directions, checked.metadata.actionVerbs, entry.baseTags,
      );
    }
    return {
      schemaVersion: OP_METADATA_VERSION,
      status: entry.baseReviewed ? 'declared' : 'unreviewed',
      actionKind: entry.baseActionKind,
      actions: entry.baseActions.map(action => ({ direction: action.direction, verb: action.verb })),
      tags: entry.baseTags.slice(),
      classificationTags: entry.baseClassificationTags.slice(),
      category: cat,
      family,
    };
  }
  const declaration = checked.metadata, directions = checked.directions;
  const baseReviewed = entry ? entry.baseReviewed : (own(declaration, 'actionKind') && own(declaration, 'actionVerbs'));
  let mode = undefined;
  if (entry && entry.compiledModes) {
    for (let i = 0; i < entry.compiledModes.length; i++) {
      const candidate = entry.compiledModes[i];
      let matched = true;
      for (let j = 0; j < candidate.when.length; j++) {
        const cond = candidate.when[j];
        if (readOwnParameterValue(op, params, cond[0], cond[2]) !== cond[1]) { matched = false; break; }
      }
      if (matched) { mode = candidate; break; }
    }
  } else {
    mode = declaration.actionModes?.find(item => Object.entries(item.when).every(([key, expected]) => {
      const value = readOwnParameterValue(op, params, key, dataProperty(op, checked.params.get(key), 'default'));
      return value === expected;
    }));
  }
  const reviewed = baseReviewed || !!mode;
  const verbs = reviewed ? { ...declaration.actionVerbs, ...mode?.verbs } : {};
  const tags = entry ? entry.baseTags.slice() : [...new Set([...(op.cryptoTags || []), ...(declaration.tags || [])])];
  const actionKind = reviewed ? mode?.actionKind || declaration.actionKind : null;
  return {
    schemaVersion: OP_METADATA_VERSION,
    status: reviewed ? 'declared' : 'unreviewed',
    actionKind,
    actions: directions.map(direction => ({ direction, verb: reviewed ? verbs[direction] : null })),
    tags,
    classificationTags: buildClassificationTags(cat, family, actionKind, reviewed, directions, verbs, tags),
    category: cat,
    family,
  };
}

/** Searchable classification derived only from declared axes. Category/family
 * membership does not certify action semantics, data ports or execution safety. */
export function operationTags(op, params = {}) {
  if (op && typeof op === 'object') {
    const { checked, entry } = inspectMetadataCached(op);
    if (entry && !entry.hasModes) {
      const cat = op.cat || null;
      const family = op.family || null;
      if (entry.baseCat !== cat || entry.baseFamily !== family || !entry.baseClassificationTags) {
        entry.baseCat = cat;
        entry.baseFamily = family;
        entry.baseClassificationTags = buildClassificationTags(
          cat, family, entry.baseActionKind, entry.baseReviewed,
          checked.directions, checked.metadata.actionVerbs, entry.baseTags,
        );
      }
      return entry.baseClassificationTags.slice();
    }
  }
  return operationMetadata(op, params).classificationTags;
}

export function operationAction(op, direction, params = {}) {
  return operationMetadata(op, params).actions.find(action => action.direction === direction)?.verb || null;
}

/** Shared presentation key; execution verbs remain stable for saved callers. */
export function operationActionLabelKey(op, direction, params = {}) {
  const metadata = operationMetadata(op, params);
  const verb = metadata.actions.find(action => action.direction === direction)?.verb;
  if (!verb) return null;
  return operationVerbLabelKey(verb, metadata.actionKind);
}

export function operationVerbLabelKey(verb, actionKind) {
  if (verb === 'verify') {
    if (actionKind === 'proof') return 'ui.action.verifyProof';
    if (actionKind !== 'signature') return 'ui.action.validate';
  }
  return `ui.action.${verb}`;
}

/** A serializable declaration for lazy metadata and external schemas. Mode
 * descriptors include only their categorical contract, never parameter values. */
export function operationMetadataDeclaration(op) {
  if (!op) return {};
  const { checked } = inspectMetadataCached(op);
  const { metadata } = checked;
  if (!own(metadata, 'metadataVersion')) return {};
  return {
    metadataVersion: OP_METADATA_VERSION,
    ...(metadata.actionDefault ? { actionDefault: metadata.actionDefault } : {}),
    ...(metadata.actionKind ? { actionKind: metadata.actionKind, actionVerbs: { ...metadata.actionVerbs } } : {}),
    ...(metadata.tags ? { tags: [...metadata.tags] } : {}),
    ...(metadata.actionModes ? { actionModes: metadata.actionModes.map(mode => ({ when: { ...mode.when }, verbs: { ...mode.verbs },
      ...(mode.actionKind ? { actionKind: mode.actionKind } : {}) })) } : {}),
  };
}
