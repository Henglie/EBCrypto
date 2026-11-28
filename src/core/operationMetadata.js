/** Declarative operation semantics. This module never runs an operation, reads
 * user content or imports presentation/storage. Execution keeps encode/decode/run. */
export const OP_METADATA_VERSION = 1;
export const ACTION_KINDS = Object.freeze(['codec', 'cipher', 'signature', 'hash', 'derive', 'generate', 'analyze', 'identify', 'attack', 'compare', 'transform']);
export const ACTION_VERBS = Object.freeze(['encode', 'decode', 'run', 'encrypt', 'decrypt', 'sign', 'verify', 'issue', 'parse', 'parseVerify',
  'construct', 'inspect', 'hash', 'hashAll', 'derive', 'generate', 'generateKeyPair', 'generateBytes', 'generateIntegers', 'compare', 'extract', 'identify', 'analyze', 'attack', 'convert']);
const DIRECTIONS = ['encode', 'decode', 'run'];
const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const plain = value => !!value && typeof value === 'object' && !Array.isArray(value)
  && [Object.prototype, null].includes(Object.getPrototypeOf(value));
const optionValue = value => plain(value) ? value.value : value;
const scalar = value => ['string', 'boolean'].includes(typeof value) || (typeof value === 'number' && Number.isFinite(value));
const fail = (op, message) => { throw new TypeError(`Operation metadata ${op?.id || '(unknown)'}: ${message}`); };

function dataOnly(op, value, seen = new Set()) {
  if (value === null || scalar(value)) return;
  if ((!plain(value) && !Array.isArray(value)) || seen.has(value)) fail(op, 'declarations must contain finite JSON data without cycles');
  seen.add(value);
  const keys = Object.keys(value);
  if (Array.isArray(value) && (keys.length !== value.length || keys.some((key, index) => key !== String(index)))) fail(op, 'declaration arrays must be dense');
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !own(descriptor, 'value')) fail(op, 'declarations cannot contain accessors');
    dataOnly(op, descriptor.value, seen);
  }
  seen.delete(value);
}

export function operationDirections(op) {
  return DIRECTIONS.filter(direction => typeof op?.[direction] === 'function'
    || (op?.__stub === true && op.availableDirections?.includes(direction)));
}

function validateVerbs(op, verbs, directions, complete) {
  if (!plain(verbs) || !Object.keys(verbs).length) fail(op, 'actionVerbs must be a nonempty plain object');
  for (const [direction, verb] of Object.entries(verbs)) {
    if (!directions.includes(direction)) fail(op, `unsupported execution direction ${direction}`);
    if (!ACTION_VERBS.includes(verb)) fail(op, `unknown action verb ${verb}`);
  }
  if (complete && directions.some(direction => !own(verbs, direction))) fail(op, 'every available execution direction needs an explicit verb');
}

/** Validate declared semantics at both eager registration and lazy seeding.
 * Undeclared operations remain compatible and explicitly unreviewed. */
export function validateOperationMetadata(op) {
  const keys = ['metadataVersion', 'actionKind', 'actionVerbs', 'actionModes', 'tags'];
  const declared = keys.some(key => key in op);
  if (!declared) return;
  if (keys.some(key => key in op && !Object.getOwnPropertyDescriptor(op, key)?.hasOwnProperty('value'))) fail(op, 'metadata must use own data properties');
  for (const key of keys) if (own(op, key)) dataOnly(op, op[key]);
  if (op.metadataVersion !== OP_METADATA_VERSION) fail(op, 'unsupported metadataVersion');
  if (op.__stub === true && (!Array.isArray(op.availableDirections) || !op.availableDirections.length
    || new Set(op.availableDirections).size !== op.availableDirections.length
    || op.availableDirections.some(direction => !DIRECTIONS.includes(direction)))) fail(op, 'stub directions must be a unique execution-direction array');
  const directions = operationDirections(op);
  if (own(op, 'actionKind')) {
    if (!ACTION_KINDS.includes(op.actionKind)) fail(op, 'unknown actionKind');
    validateVerbs(op, op.actionVerbs, directions, true);
  } else if (own(op, 'actionVerbs') || own(op, 'actionModes')) fail(op, 'actions require an explicit actionKind');
  if (own(op, 'tags')) {
    if (!Array.isArray(op.tags) || new Set(op.tags).size !== op.tags.length
      || op.tags.some(tag => typeof tag !== 'string' || !/^(domain|purpose|scope|data|math):[a-z0-9]+(?:-[a-z0-9]+)*$/.test(tag))) fail(op, 'tags must be unique, namespaced semantic tokens');
  }
  if (!own(op, 'actionModes')) return;
  if (!Array.isArray(op.actionModes)) fail(op, 'actionModes must be an array');
  const params = new Map((op.params || []).map(param => [param.key, param]));
  for (const [index, mode] of op.actionModes.entries()) {
    if (!plain(mode) || Object.keys(mode).some(key => !['when', 'verbs', 'actionKind'].includes(key))) fail(op, 'invalid action mode');
    if (!plain(mode.when) || !Object.keys(mode.when).length) fail(op, 'mode requires exact categorical conditions');
    if (own(mode, 'actionKind') && !ACTION_KINDS.includes(mode.actionKind)) fail(op, 'unknown mode actionKind');
    validateVerbs(op, mode.verbs, directions, false);
    for (const [key, value] of Object.entries(mode.when)) {
      const param = params.get(key);
      if (!param || param.sensitive === true) fail(op, `mode condition cannot read missing or sensitive parameter ${key}`);
      for (const field of ['type', 'default', 'options']) {
        const descriptor = Object.getOwnPropertyDescriptor(param, field);
        if (field in param && (!descriptor || !own(descriptor, 'value'))) fail(op, 'mode parameter definitions cannot contain accessors');
      }
      if (Array.isArray(param.options)) for (let index = 0; index < param.options.length; index++) {
        const descriptor = Object.getOwnPropertyDescriptor(param.options, index);
        if (!descriptor || !own(descriptor, 'value')) fail(op, 'mode choices must be dense data');
        const choice = descriptor.value;
        if (plain(choice) && !own(Object.getOwnPropertyDescriptor(choice, 'value') || {}, 'value')) fail(op, 'mode option values cannot contain accessors');
      }
      const values = param.type === 'bool' ? [false, true] : param.type === 'select' && Array.isArray(param.options) ? param.options.map(optionValue) : [];
      if (!scalar(value) || values.some(choice => !scalar(choice)) || new Set(values).size !== values.length
        || (own(param, 'default') && (!scalar(param.default) || !values.includes(param.default)))) fail(op, `mode settings for ${key} must be finite JSON scalar choices`);
      if (!values.includes(value)) fail(op, `mode condition is outside declared choices for ${key}`);
    }
    for (const previous of op.actionModes.slice(0, index)) {
      const keys = Object.keys(mode.when).filter(key => own(previous.when, key));
      if (!keys.some(key => previous.when[key] !== mode.when[key])) fail(op, 'actionModes overlap; each configuration must resolve unambiguously');
    }
  }
}

/** Resolve labels from public categorical settings, never from names, key
 * presence, secret values, descriptions or algorithm function text. */
export function operationMetadata(op, params = {}) {
  const directions = operationDirections(op);
  const reviewed = !!op && own(op, 'metadataVersion') && own(op, 'actionKind') && own(op, 'actionVerbs')
    && op.metadataVersion === OP_METADATA_VERSION && ACTION_KINDS.includes(op.actionKind);
  const mode = reviewed ? op.actionModes?.find(entry => Object.entries(entry.when).every(([key, expected]) => {
    const value = own(params, key) ? params[key] : op.params?.find(param => param.key === key)?.default;
    return value === expected;
  })) : null;
  const verbs = reviewed ? { ...op.actionVerbs, ...mode?.verbs } : {};
  const tags = [...new Set([...(op?.cryptoTags || []), ...(op?.tags || [])])];
  const actionKind = reviewed ? mode?.actionKind || op.actionKind : null;
  return {
    schemaVersion: OP_METADATA_VERSION,
    status: reviewed ? 'declared' : 'unreviewed',
    actionKind,
    actions: directions.map(direction => ({ direction, verb: reviewed ? verbs[direction] : null })),
    tags,
    classificationTags: [...new Set([
      ...(op?.cat ? [`category:${op.cat}`] : []),
      ...(op?.family ? [`family:${op.family}`] : []),
      ...(actionKind ? [`action:${actionKind}`] : []),
      ...(reviewed ? directions.map(direction => `verb:${verbs[direction]}`) : []),
      ...tags,
    ])],
    category: op?.cat || null,
    family: op?.family || null,
  };
}

/** Searchable classification derived only from declared axes. Category/family
 * membership does not certify action semantics, data ports or execution safety. */
export function operationTags(op, params = {}) {
  return operationMetadata(op, params).classificationTags;
}

export function operationAction(op, direction, params = {}) {
  return operationMetadata(op, params).actions.find(action => action.direction === direction)?.verb || null;
}

/** A serializable declaration for lazy metadata and external schemas. Mode
 * descriptors include only their categorical contract, never parameter values. */
export function operationMetadataDeclaration(op) {
  if (!op || !own(op, 'metadataVersion') || op.metadataVersion !== OP_METADATA_VERSION) return {};
  return {
    metadataVersion: OP_METADATA_VERSION,
    ...(op.actionKind ? { actionKind: op.actionKind, actionVerbs: { ...op.actionVerbs } } : {}),
    ...(op.tags ? { tags: [...op.tags] } : {}),
    ...(op.actionModes ? { actionModes: op.actionModes.map(mode => ({ when: { ...mode.when }, verbs: { ...mode.verbs },
      ...(mode.actionKind ? { actionKind: mode.actionKind } : {}) })) } : {}),
  };
}
