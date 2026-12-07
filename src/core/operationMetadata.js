/** Declarative operation semantics. This module never runs an operation, reads
 * user content or imports presentation/storage. Execution keeps encode/decode/run. */
export const OP_METADATA_VERSION = 1;
export const ACTION_KINDS = Object.freeze(['codec', 'cipher', 'signature', 'proof', 'hash', 'derive', 'generate', 'analyze', 'identify', 'attack', 'compare', 'transform']);
export const ACTION_VERBS = Object.freeze(['encode', 'decode', 'run', 'encrypt', 'decrypt', 'sign', 'verify', 'issue', 'parse', 'parseVerify',
  'construct', 'inspect', 'hash', 'hashAll', 'derive', 'generate', 'generateKeyPair', 'generateBytes', 'generateIntegers', 'compare', 'extract', 'identify', 'analyze', 'attack', 'convert',
  'calculate', 'split', 'recover', 'embed', 'simulate', 'prove']);
const DIRECTIONS = ['encode', 'decode', 'run'];
const METADATA_KEYS = ['metadataVersion', 'actionKind', 'actionVerbs', 'actionDefault', 'actionModes', 'tags'];
const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const object = value => !!value && (typeof value === 'object' || typeof value === 'function');
const plain = value => !!value && typeof value === 'object' && !Array.isArray(value)
  && [Object.prototype, null].includes(Object.getPrototypeOf(value));
const scalar = value => ['string', 'boolean'].includes(typeof value) || (typeof value === 'number' && Number.isFinite(value));
const fail = (op, message) => {
  const id = object(op) ? Object.getOwnPropertyDescriptor(op, 'id')?.value : undefined;
  throw new TypeError(`Operation metadata ${typeof id === 'string' ? id : '(unknown)'}: ${message}`);
};

// Read the descriptor before its value. Inherited or hidden schema fields cannot
// supply defaults, condition keys or executable accessors. Parameter labels and
// unrelated legacy callbacks are deliberately outside this data boundary.
function dataProperty(op, value, key, required = false) {
  const descriptor = object(value) ? Object.getOwnPropertyDescriptor(value, key) : undefined;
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
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) fail(op, `${label} must be a plain dense array`);
  const length = Object.getOwnPropertyDescriptor(value, 'length').value;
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
    const descriptor = Object.getOwnPropertyDescriptor(choice, key);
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
  if (!['bool', 'select'].includes(type)) fail(op, `condition requires a finite parameter ${key}`);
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
      const property = Object.getOwnPropertyDescriptor(target, direction);
      if (property) {
        if (!own(property, 'value')) fail(op, 'execution directions cannot be supplied by accessors');
        return typeof property.value === 'function' || (stub && available.includes(direction));
      }
      target = Object.getPrototypeOf(target);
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
    if (!ACTION_VERBS.includes(verb)) fail(op, `unknown action verb ${verb}`);
  }
  if (complete && directions.some(direction => !own(verbs, direction))) fail(op, 'every available execution direction needs an explicit verb');
}

function inspectMetadata(op, { stub = false, registration = false } = {}) {
  const metadata = Object.create(null);
  for (const key of METADATA_KEYS) if (key in op) {
    metadata[key] = dataProperty(op, op, key, true);
    dataOnly(op, metadata[key]);
  }
  const rawParams = dataProperty(op, op, 'params');
  const params = registration || own(metadata, 'actionModes') ? parameterIndex(op, rawParams) : null;
  const cryptoTags = dataProperty(op, op, 'cryptoTags');
  if (cryptoTags !== undefined) { dataArray(op, cryptoTags, 'cryptoTags'); dataOnly(op, cryptoTags); }
  if (!Object.keys(metadata).length) return { metadata, params, directions: directionData(op, stub) };
  if (metadata.metadataVersion !== OP_METADATA_VERSION) fail(op, 'unsupported metadataVersion');
  if (stub || dataProperty(op, op, '__stub') === true) {
    const directions = dataArray(op, dataProperty(op, op, 'availableDirections', true), 'stub directions');
    if (!directions.length || new Set(directions).size !== directions.length || directions.some(direction => !DIRECTIONS.includes(direction))) fail(op, 'stub directions must be a unique execution-direction array');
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
    if (!ACTION_KINDS.includes(metadata.actionKind)) fail(op, 'unknown actionKind');
    validateVerbs(op, metadata.actionVerbs, directions, true);
  } else if (own(metadata, 'actionVerbs') || (!conditional && own(metadata, 'actionModes'))) fail(op, 'actions require an explicit actionKind or unreviewed default');
  if (own(metadata, 'tags')) {
    const tags = dataArray(op, metadata.tags, 'tags');
    if (new Set(tags).size !== tags.length || tags.some(tag => typeof tag !== 'string' || !/^(domain|purpose|scope|data|math):[a-z0-9]+(?:-[a-z0-9]+)*$/.test(tag))) fail(op, 'tags must be unique, namespaced semantic tokens');
  }
  if (!own(metadata, 'actionModes')) return { metadata, params, directions };
  const modes = dataArray(op, metadata.actionModes, 'actionModes');
  for (let index = 0; index < modes.length; index++) {
    const mode = modes[index];
    if (!plain(mode) || Object.keys(mode).some(key => !['when', 'verbs', 'actionKind'].includes(key))) fail(op, 'invalid action mode');
    const when = dataProperty(op, mode, 'when', true), verbs = dataProperty(op, mode, 'verbs', true);
    dataProperty(op, mode, 'actionKind');
    if (!plain(when) || !Object.keys(when).length) fail(op, 'mode requires exact categorical conditions');
    if (conditional && !own(mode, 'actionKind')) fail(op, 'conditional action modes require an explicit actionKind');
    if (own(mode, 'actionKind') && !ACTION_KINDS.includes(mode.actionKind)) fail(op, 'unknown mode actionKind');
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

/** Validate before registration copies or changes a descriptor. The stub option
 * inspects a raw lazy declaration before registry supplies its __stub marker. */
export function validateOperationMetadata(op, { stub = false } = {}) {
  inspectMetadata(op, { stub, registration: true });
}

/** Resolve labels from public categorical settings, never from names, key
 * presence, secret values, descriptions or algorithm function text. */
export function operationMetadata(op, params = {}) {
  const checked = op ? inspectMetadata(op) : { metadata: {}, directions: [], params: null };
  const declaration = checked.metadata, directions = checked.directions;
  const baseReviewed = own(declaration, 'actionKind') && own(declaration, 'actionVerbs');
  const mode = declaration.actionModes?.find(entry => Object.entries(entry.when).every(([key, expected]) => {
    const value = readOwnParameterValue(op, params, key, dataProperty(op, checked.params.get(key), 'default'));
    return value === expected;
  }));
  const reviewed = baseReviewed || !!mode;
  const verbs = reviewed ? { ...declaration.actionVerbs, ...mode?.verbs } : {};
  const tags = [...new Set([...(op?.cryptoTags || []), ...(declaration.tags || [])])];
  const actionKind = reviewed ? mode?.actionKind || declaration.actionKind : null;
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
  const { metadata } = inspectMetadata(op);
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
