import { normalizeInput, inputBytes, inputError } from './inputContract.js';
import { parseProductDataUrl } from './productResult.js';
import { productWarnings } from './productStatus.js';

export const TASK_SCHEMA_VERSION = 1;
export const BATCH_TASK_LIMITS = Object.freeze({ maxTasks: 200, maxInputBytes: 8 * 1024 * 1024, maxTotalInputBytes: 32 * 1024 * 1024, maxTextBytes: 8 * 1024 * 1024,
  maxFiles: 200, maxFileBytes: 8 * 1024 * 1024, maxTotalBytes: 32 * 1024 * 1024 });
// An explicit rollout scope, not a heuristic claim that every registered op works.
// Entries require batch/single equivalence and fixed expected outputs; named
// comparison operands additionally pass the CSV peer-input consumer checks.
export const BATCH_TASK_OPS = Object.freeze([
  'a1z26', 'addLineNumbers', 'adler32', 'aes', 'aesCmac', 'aesKeyWrap', 'affine', 'albam',
  'alternatingCaps', 'aria', 'asciiOffset', 'asciiSum', 'atbash', 'autokey', 'b64urlJson', 'babaiCvp',
  'bacon', 'balancedTernary', 'base100', 'base16', 'base32', 'base36', 'base45', 'base58',
  'base62', 'base64', 'base85', 'base91', 'base92', 'beaufort', 'beaufortVariant', 'bifid',
  'big5', 'binPad', 'bitReverse', 'blake2b', 'blake2s', 'blowfish', 'braille', 'bsdSum',
  'byteReverse', 'caesar', 'cborEncode', 'chacha20', 'chineseNum', 'color', 'columnar', 'crc16',
  'crc16Arc', 'crc16CcittTrue', 'crc16Modbus', 'crc16Xmodem', 'crc32', 'crc32c', 'crc64', 'crc8', 'crc8_maxim', 'crockford32', 'des', 'des3',
  'dcode-extras-2026-10/game-lexicon', 'dcode-extras-2026-10/lex-ladder',
  'diffTool', 'dsaReuseK', 'ecdsaReuseK', 'gifFrames', 'gronsfeld', 'hammingDistance', 'hmac', 'htmlEntity', 'levenshtein', 'luhn', 'md4', 'md5', 'morse',
  'playfair', 'punycode', 'quotedPrintable', 'rabbit', 'radixStringXor', 'railFence', 'rc4', 'ripemd160', 'rot13',
  'rot47', 'rsaCommonModulus', 'rsaCrt', 'rsaModpow', 'salsa20', 'schnorrReuseK', 'scytale', 'sha1', 'sha224', 'sha256', 'sha3',
  'sha384', 'sha512', 'shake128', 'shake256', 'sm3', 'sm4', 'strContrast', 'tea', 'unicodeEscape', 'url', 'uuencode',
  'vigenere', 'whirlpool', 'xor', 'xtea', 'xxencode', 'xxtea', 'z85', 'zipCreate', 'zipEntries', 'zipExtract'
]);
const encoder = new TextEncoder();
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const fail = (code, message) => { throw inputError(code, message); };

export function taskLimits(overrides = {}) {
  if (!overrides || typeof overrides !== 'object' || Array.isArray(overrides)) fail('TASK_LIMIT', 'Limits must be an object');
  const out = { ...BATCH_TASK_LIMITS };
  for (const [key, value] of Object.entries(overrides)) {
    if (!own(out, key) || !Number.isSafeInteger(value) || value < 0) fail('TASK_LIMIT', 'Invalid limit: ' + key);
    out[key] = value;
  }
  return out;
}
export function taskDataSize(value, seen = new Set()) {
  if (typeof value === 'string') return encoder.encode(value).byteLength;
  if (value instanceof ArrayBuffer || ArrayBuffer.isView(value)) return value.byteLength;
  if (!value || typeof value !== 'object') return 0;
  if (seen.has(value)) return 0;
  seen.add(value);
  return Object.entries(value).reduce((sum, [key, v]) => sum + encoder.encode(key).byteLength + taskDataSize(v, seen), 0);
}
export function normalizeTask(op, request, options = {}) {
  if (!request || typeof request.taskId !== 'string' || !request.taskId || request.taskId.length > 128 || /[\x00-\x1f\x7f]/.test(request.taskId)) fail('TASK_ID', 'A nonempty taskId of at most 128 characters is required');
  const attempt = request.attempt ?? 1;
  if (!Number.isSafeInteger(attempt) || attempt < 1) fail('TASK_ATTEMPT', 'attempt must be a positive safe integer');
  // options.rollout is a verification-harness override; execution hosts never pass it.
  const rollout = Array.isArray(options.rollout) ? options.rollout : BATCH_TASK_OPS;
  if (!rollout.includes(op?.id)) fail('TASK_UNSUPPORTED', 'Operation is outside the verified batch rollout: ' + op?.id);
  const limits = taskLimits(options.limits);
  // Check the original memory payload before copying it into the canonical task.
  if (taskDataSize(request) > limits.maxInputBytes) fail('TASK_INPUT_BUDGET', 'Task input and parameters exceed the input budget');
  const normalized = normalizeInput(op, request);
  // These two batch XOFs return two hexadecimal characters per output byte.
  if (op.id === 'shake128' || op.id === 'shake256') {
    const length = Math.max(0, Math.floor(normalized.params.outLen ?? 32) || 0);
    const maximum = Math.floor(Math.min(limits.maxTextBytes, limits.maxTotalBytes) / 2);
    if (!Number.isSafeInteger(length) || length > maximum) fail('TASK_OUTPUT_BUDGET', 'SHAKE output exceeds the batch result budget (' + maximum + ' output bytes)');
  }
  delete normalized.params._allowLimitOverride;
  if (options.allowOverLimit === true) normalized.params._allowLimitOverride = true;
  return { ...normalized, taskId: request.taskId, attempt };
}
export function taskFailure(task, error, status = 'error') {
  if (!['error', 'cancelled', 'timeout', 'skipped'].includes(status)) fail('RESULT_STATUS', 'Invalid failure status');
  const e = error instanceof Error ? error : inputError('TASK_ERROR', typeof error === 'string' ? error : 'Task failed');
  return { schemaVersion: TASK_SCHEMA_VERSION, taskId: task.taskId, attempt: task.attempt ?? 1, opId: task.opId,
    status, text: '', files: [], error: { code: e.code || 'TASK_ERROR', message: e.message, ...(e.meta ? { meta: e.meta } : {}) }, omitted: [], budget: { usedBytes: 0, usedFiles: 0 } };
}

/** Validate and copy structured output without coercing unsupported values. */
export function taskResultJson(value) {
  const visit = (v, stack = new Set()) => {
    if (v === null || typeof v === 'string' || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))) return;
    if (!v || typeof v !== 'object' || stack.has(v) || (!Array.isArray(v) && ![Object.prototype, null].includes(Object.getPrototypeOf(v)))) fail('RESULT_TYPE', 'Expected plain finite JSON data');
    if (Array.isArray(v) && Object.getPrototypeOf(v) !== Array.prototype) fail('RESULT_TYPE', 'Expected a plain JSON array');
    if (Array.isArray(v) && Reflect.ownKeys(v).length !== v.length + 1) fail('RESULT_TYPE', 'Expected a dense JSON array');
    if (Array.isArray(v)) for (let index = 0; index < v.length; index++) if (!own(v, index)) fail('RESULT_TYPE', 'Expected a dense JSON array');
    stack.add(v);
    for (const key of Reflect.ownKeys(v)) {
      if (Array.isArray(v) && key === 'length') continue;
      const property = Object.getOwnPropertyDescriptor(v, key);
      if (typeof key !== 'string' || !property.enumerable || !own(property, 'value')) fail('RESULT_TYPE', 'Structured output must contain JSON data properties');
      visit(property.value, stack);
    }
    stack.delete(v);
  };
  visit(value);
  const text = JSON.stringify(value);
  if (text === undefined) fail('RESULT_TYPE', 'Unsupported structured output');
  return { text, value: JSON.parse(text), bytes: encoder.encode(text).byteLength };
}

/** A result is complete inside its budget; any dropped content makes it an error. */
export function normalizeTaskResult(task, value, options = {}) {
  const limits = taskLimits(options.limits);
  const result = { schemaVersion: TASK_SCHEMA_VERSION, taskId: task.taskId, attempt: task.attempt ?? 1, opId: task.opId,
    status: 'ok', text: '', files: [], error: null, omitted: [], budget: { usedBytes: 0, usedFiles: 0 } };
  let files = [], primaryBytes = null, structured = null, warningData = null;
  const isBytes = value instanceof ArrayBuffer || ArrayBuffer.isView(value);
  if (typeof value === 'string') result.text = value;
  else if (isBytes) files = [{ name: 'result.bin', bytes: value }];
  else if (value && typeof value === 'object' && !Array.isArray(value) && (['text', 'files', 'bytes', 'json', 'error'].some(key => own(value, key))
      || ['ok', 'error', 'cancelled', 'timeout', 'skipped'].includes(value.status))) {
    const sensitivity = Object.getOwnPropertyDescriptor(value, 'sensitive');
    if (sensitivity) {
      if (!sensitivity.enumerable || !Object.prototype.hasOwnProperty.call(sensitivity, 'value')
          || typeof sensitivity.value !== 'boolean') fail('RESULT_SENSITIVE', 'Product sensitivity must be an enumerable boolean');
      if (sensitivity.value) result.sensitive = true;
    }
    if (own(value, 'status') && !['ok', 'error', 'cancelled', 'timeout', 'skipped'].includes(value.status)) fail('RESULT_STATUS', 'Unknown execution status');
    if (own(value, 'text') && typeof value.text !== 'string') fail('RESULT_TEXT', 'Product text must be a string');
    if (own(value, 'files') && !Array.isArray(value.files)) fail('RESULT_FILES', 'Product files must be an array');
    result.text = value.text ?? ''; files = value.files ?? [];
    const warnings = productWarnings(value);
    if (warnings.length) warningData = taskResultJson(warnings);
    if (own(value, 'json')) structured = taskResultJson(value.json);
    if (own(value, 'bytes')) {
      const length = Array.isArray(value.bytes) ? value.bytes.length : value.bytes?.byteLength;
      if (!Number.isSafeInteger(length)) fail('RESULT_BYTES', 'Primary bytes require a byte array');
      if (length > limits.maxTotalBytes) result.omitted.push({ kind: 'bytes', bytes: length, reason: 'RESULT_BUDGET' });
      else primaryBytes = inputBytes(value.bytes);
    }
    if (['cancelled', 'timeout', 'skipped'].includes(value.status)) {
      result.status = value.status;
      result.error = { code: 'RESULT_' + value.status.toUpperCase(), message: typeof value.error === 'string' ? value.error : 'Operation ' + value.status };
    }
    if (value.error || value.status === 'error') {
      if (result.status === 'ok') result.status = 'error';
      result.error = { code: typeof value.error?.code === 'string' ? value.error.code : result.error?.code || 'RESULT_ERROR',
        message: typeof value.error === 'string' ? value.error : typeof value.error?.message === 'string' ? value.error.message : result.error?.message || 'Operation returned an error' };
    }
  } else if (value !== undefined && value !== null) {
    structured = taskResultJson(value);
    result.text = structured.text;
  } else fail('RESULT_TYPE', 'Null/undefined operation results are not successful output');
  const textBytes = encoder.encode(result.text).byteLength;
  if (textBytes > limits.maxTextBytes || textBytes > limits.maxTotalBytes) {
    result.text = ''; result.omitted.push({ kind: 'text', bytes: textBytes, reason: 'RESULT_BUDGET' });
  } else result.budget.usedBytes = textBytes;
  if (warningData !== null) {
    if (warningData.bytes + result.budget.usedBytes > limits.maxTotalBytes) result.omitted.push({ kind: 'warnings', bytes: warningData.bytes, reason: 'RESULT_BUDGET' });
    else { result.warnings = warningData.value; result.budget.usedBytes += warningData.bytes; }
  }
  if (primaryBytes !== null) {
    if (primaryBytes.byteLength + result.budget.usedBytes > limits.maxTotalBytes) result.omitted.push({ kind: 'bytes', bytes: primaryBytes.byteLength, reason: 'RESULT_BUDGET' });
    else { result.bytes = primaryBytes; result.budget.usedBytes += primaryBytes.byteLength; }
  }
  if (structured !== null) {
    if (structured.bytes + result.budget.usedBytes > limits.maxTotalBytes) result.omitted.push({ kind: 'json', bytes: structured.bytes, reason: 'RESULT_BUDGET' });
    else { result.json = structured.value; result.budget.usedBytes += structured.bytes; }
  }
  const count = Math.min(files.length, limits.maxFiles);
  for (let i = 0; i < count; i++) {
    const file = files[i];
    try {
      if (!file || typeof file !== 'object' || (!own(file, 'bytes') && !own(file, 'dataUrl'))) fail('RESULT_FILE', 'File requires bytes or dataUrl');
      const name = file.name ?? `file-${i + 1}.bin`;
      if (typeof name !== 'string' || !name || /[\x00-\x1f\x7f]/.test(name)) fail('RESULT_FILE_NAME', 'Invalid product filename');
      let bytes, inferredMime;
      if (own(file, 'bytes')) {
        const n = Array.isArray(file.bytes) ? file.bytes.length : file.bytes?.byteLength;
        if (!Number.isSafeInteger(n) || n > limits.maxFileBytes || n + result.budget.usedBytes > limits.maxTotalBytes) fail('RESULT_BUDGET', 'File exceeds output budget');
        bytes = inputBytes(file.bytes);
      } else {
        if (typeof file.dataUrl !== 'string' || file.dataUrl.length > limits.maxFileBytes * 4 + 1024) fail('RESULT_BUDGET', 'Encoded data URL exceeds output budget');
        const parsed = parseProductDataUrl(file.dataUrl); bytes = parsed.bytes; inferredMime = parsed.mime;
      }
      const mime = file.mime ?? inferredMime ?? 'application/octet-stream';
      if (typeof mime !== 'string' || /[\r\n\x00]/.test(mime)) fail('RESULT_MIME', 'Invalid product MIME');
      if (bytes.byteLength > limits.maxFileBytes || bytes.byteLength + result.budget.usedBytes > limits.maxTotalBytes) fail('RESULT_BUDGET', 'File exceeds output budget');
      result.files.push({ name, mime, bytes, size: bytes.byteLength });
      result.budget.usedBytes += bytes.byteLength; result.budget.usedFiles++;
    } catch (error) { result.omitted.push({ index: i, reason: error.code || 'RESULT_FILE', message: error.message }); }
  }
  if (files.length > count) result.omitted.push({ index: count, count: files.length - count, reason: 'RESULT_FILE_COUNT' });
  if (result.omitted.length) { result.status = 'error'; result.error = { code: 'RESULT_INCOMPLETE', message: 'Output is incomplete; see omitted entries' }; }
  return result;
}
