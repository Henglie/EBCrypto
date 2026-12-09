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
  'a1z26', 'a51', 'a52', 'abaddonCipher', 'acrostic', 'addLineNumbers', 'adfgvx', 'adfgx',
  'adler32', 'adsTool', 'aes', 'aesCmac', 'aesKeyWrap', 'affine', 'albam', 'alberti',
  'alienAlphabet', 'alternatingCaps', 'americanMorse', 'amsco', 'archiveUnified', 'aria', 'asciiControl', 'asciiOffset',
  'asciiRadix', 'asciiSum', 'ascon', 'asconHash', 'asn1Parse', 'astroSymbols', 'atbash', 'autokey',
  'b64CompressedProbe', 'b64urlJson', 'babaiCvp', 'babylonianNumerals', 'bacon', 'baguaCodec', 'baiJiaXing', 'balancedTernary',
  'base100', 'base16', 'base2048', 'base32', 'base36', 'base45', 'base58', 'base58check',
  'base62', 'base64', 'base64decompress', 'base64dict', 'base65536', 'base69', 'base85', 'base85b',
  'base85ipv6', 'base91', 'base92', 'baseCustom', 'baudot', 'bazeries', 'bcd', 'beaufort',
  'beaufortVariant', 'bech32', 'bellaso', 'bifid', 'big5', 'bin2img', 'binPad', 'binhex',
  'bitReverse', 'bitRotate', 'blake2b', 'blake2s', 'blake3', 'blowfish', 'blub', 'bmpPalette',
  'bmpSizeRecover', 'braille', 'brainfuck', 'bsdSum', 'bsonParse', 'bsonSerialize', 'btcAddressIdent', 'bubblebabble',
  'bwt', 'byteArith', 'byteReverse', 'byteSwap', 'bzip2Dec', 'caesar', 'caesarBox', 'camellia',
  'cangjie', 'carbonaro', 'caretMdecode', 'cartesianProduct', 'caseBitStego', 'cast5', 'cast6', 'cborEncode',
  'cborParse', 'cetacean', 'chacha20', 'chacha20Poly1305', 'chaocipher', 'chineseNum', 'chromeTime', 'chuckUnary',
  'cidrCalc', 'citrixCtx1', 'cityhash', 'clockCipher', 'cmacExt', 'cnTelegraph', 'cnTelegraphMorse', 'cnidCheck',
  'cobs', 'collon', 'color', 'columnar', 'cookieParse', 'countOccurrences', 'countingRods', 'cow',
  'crc16', 'crc16Arc', 'crc16CcittTrue', 'crc16Modbus', 'crc16Xmodem', 'crc32', 'crc32c', 'crc64',
  'crc8', 'crc8_maxim', 'crcChecksum', 'crcGeneric', 'crockford32', 'cshake', 'ctph', 'curveCipher',
  'cx52', 'dancingMen', 'dataConvert', 'dataPadding', 'dcode-extras-2026-10/cipher-myszkowski', 'dcode-extras-2026-10/cipher-quagmire', 'dcode-extras-2026-10/d1-albhed', 'dcode-extras-2026-10/d1-ascii-shift',
  'dcode-extras-2026-10/d1-cadran', 'dcode-extras-2026-10/d1-four-elements', 'dcode-extras-2026-10/d1-modulo', 'dcode-extras-2026-10/d1-naknak', 'dcode-extras-2026-10/d1-playfair', 'dcode-extras-2026-10/d1-prime-mult', 'dcode-extras-2026-10/d1-progressive-caesar', 'dcode-extras-2026-10/d1-rozier',
  'dcode-extras-2026-10/d1-tictactoe', 'dcode-extras-2026-10/d1-tomtom', 'dcode-extras-2026-10/d1-unicode-shift', 'dcode-extras-2026-10/d1-wolseley', 'dcode-extras-2026-10/d4-base26', 'dcode-extras-2026-10/d4-base37', 'dcode-extras-2026-10/d4-boustrophedon', 'dcode-extras-2026-10/d4-caesar-box',
  'dcode-extras-2026-10/d4-excess3', 'dcode-extras-2026-10/d4-fib-coding', 'dcode-extras-2026-10/d4-javanais', 'dcode-extras-2026-10/d4-louchebem', 'dcode-extras-2026-10/d4-metaphone', 'dcode-extras-2026-10/d4-mirror-text', 'dcode-extras-2026-10/d4-negafib-coding', 'dcode-extras-2026-10/d4-pig-latin',
  'dcode-extras-2026-10/d4-reverse-text', 'dcode-extras-2026-10/d4-soundex', 'dcode-extras-2026-10/d4-spiral', 'dcode-extras-2026-10/d4-ubchi', 'dcode-extras-2026-10/d4-upside-down', 'dcode-extras-2026-10/d4-zbase32', 'dcode-extras-2026-10/game-lexicon', 'dcode-extras-2026-10/lex-ladder',
  'dcode-extras-2026-10/num-bengali', 'dcode-extras-2026-10/num-bibi', 'dcode-extras-2026-10/num-cistercian', 'dcode-extras-2026-10/num-dice', 'dcode-extras-2026-10/num-domino', 'dcode-extras-2026-10/num-frenchwords', 'dcode-extras-2026-10/num-greek', 'dcode-extras-2026-10/num-hebrew',
  'dcode-extras-2026-10/num-kaktovik', 'dcode-extras-2026-10/num-ogham', 'dcode-extras-2026-10/num-powers10', 'dcode-extras-2026-10/num-sevenseg', 'dcode-extras-2026-10/num-shadok', 'dcode-extras-2026-10/num-soroban', 'dcode-extras-2026-10/num-tally', 'dcode-extras-2026-10/num-tifinagh',
  'dcode-extras-2026-10/num-unicodedigits', 'dcode-extras-2026-10/sym-altcodes', 'dcode-extras-2026-10/sym-braille-gs8', 'dcode-extras-2026-10/sym-hexagram', 'dcode-extras-2026-10/sym-klingon', 'dcode-extras-2026-10/sym-pigpen', 'dcode-extras-2026-10/txt-accents', 'dcode-extras-2026-10/txt-boustrophedon',
  'dcode-extras-2026-10/txt-case', 'dcode-extras-2026-10/txt-despace', 'dcode-extras-2026-10/txt-duplicates', 'dcode-extras-2026-10/txt-reverse', 'dcode-extras-2026-10/txt-sortchars', 'dcode-extras-2026-10/txt-sortlist', 'dcode-extras-2026-10/txt-updown', 'deadfish',
  'debruijn', 'decabit', 'defangIp', 'defangUrl', 'deflateRawCodec', 'des', 'des3', 'diana',
  'diffManchester', 'diffTool', 'dna', 'doubleTrans', 'dropBytes', 'dropNthBytes', 'dsaReuseK', 'e0',
  'ean13', 'ebcdic', 'ecdsaReuseK', 'ecoji', 'egyptianNumerals', 'eightdiagram', 'element', 'elfInfo',
  'elias', 'enigma', 'enigmaCC', 'entropy', 'escapeSmartChars', 'ethAddressIdent', 'eucKr', 'everyN',
  'evpBytesToKey', 'excelDate', 'exifExtract', 'expandAlphabetRange', 'extractAll', 'extractHashes', 'factorialBase', 'fangUrl',
  'fenham', 'fialka', 'fileByteBridge', 'fileHeaderRepair', 'fileTree', 'filetime', 'flashSwirl', 'fletcher',
  'fnv1a', 'foremostCarve', 'formatSniff', 'fourB5B', 'fourCorner', 'foursquare', 'foursquarekw', 'fracmorse',
  'freqDist', 'fromHexContent', 'fullwidth', 'futhark', 'gb18030', 'gb2312QuWei', 'gbCharset', 'gematria',
  'generateAllChecksums', 'generateAllHashes', 'geoDms', 'geoHash', 'geoMaidenhead', 'geoPlusCode', 'geoUtm', 'getAllCasings',
  'ghash', 'gifComment', 'gifFrames', 'gifTiming', 'goldbug', 'gostHash', 'grain128aead', 'grainV1',
  'graycode', 'gromark', 'gronsfeld', 'grostl', 'gzipCodec', 'hammingCode', 'hammingDistance', 'hanziToPinyin',
  'has160', 'hashTypeIdentify', 'haversine', 'hc128', 'hc256', 'hebern', 'hexContent', 'hexRange', 'hexReverse',
  'hexStats', 'hexdump', 'hill', 'hkdf', 'hmac', 'htmlCommentExtract', 'htmlEntity', 'htmlToText',
  'httpDechunk', 'huffmanCodec', 'huoxingwen', 'iban', 'iccStrip', 'idea', 'ieee754', 'imageStructUnified',
  'imgFft', 'ipChecksum', 'ipv4Int', 'ipv6Format', 'isbn', 'javaSerializeIdent', 'jh', 'jianfan',
  'jpegAppList', 'jsBeautify', 'jsEscape', 'jsHex', 'jsMinify', 'julianDate', 'kamasutra', 'keccak256',
  'kenny', 'keyboard', 'keyword9', 'keywordcipher', 'kl7', 'kmac', 'kryha', 'kupyna',
  'kuznyechik', 'latinCharset', 'lc4', 'leetSpeak', 'levenshtein', 'lmHash', 'lorenz', 'ls47',
  'lsbEmbed', 'luhn', 'lzma', 'lzstring', 'lzw', 'm138a', 'm209', 'macFormat',
  'machoParse', 'magma', 'magnetParse', 'manchester', 'marineFlags', 'mars', 'mayaNumerals', 'md2',
  'md4', 'md5', 'md6', 'mickey', 'miller', 'mirrorLetters', 'mixHexOctBin', 'modhex',
  'monomeBinome', 'morbit', 'morse', 'msgpackEncode', 'msgpackParse', 'multilineBase64', 'murmur3_32', 'natoAlphabet',
  'negabase', 'nema', 'netbios', 'nihilist', 'nihilistCipher', 'noekeon', 'nrzi', 'nthChar',
  'ntlm', 'numToPinyin', 'ook', 'otp', 'padLines', 'parityBit', 'pawnshop', 'pbkdf2',
  'pcapParse', 'pdfObjects', 'peInfo', 'pearson', 'phillips', 'phpSerializeParse', 'pigpen', 'pipNumerals',
  'pizzini', 'playfair', 'pngChunkList', 'pngHeight', 'pngSizeRecover', 'pngText', 'pollux', 'poly1305',
  'polybius', 'porta', 'powerSet', 'present', 'progCalc', 'protobufEncode', 'protobufParse', 'punycode',
  'purple', 'quotedPrintable', 'qweAbc', 'rabbit', 'radix64', 'radixAll', 'radixConvert', 'radixN',
  'radixStringXor', 'ragbaby', 'railFence', 'rc2', 'rc4', 'rc4Drop', 'rc5', 'rc6',
  'redefence', 'removeAnsiEscapeCodes', 'removeDiacritics', 'removeLineNumbers', 'removeNullBytes', 'removeWhitespace', 'ripemd160', 'rison',
  'rle', 'roman', 'ror13Hash', 'rot13', 'rot18', 'rot47', 'rot5', 'rot8000',
  'rotSpecial', 'routeCipher', 'rs44', 'rsaCommonModulus', 'rsaCrt', 'rsaModpow', 'runningkey', 'salsa20',
  'schnorrReuseK', 'scoutStick', 'scytale', 'secom', 'seed', 'semaphore', 'serpent', 'sg41',
  'sga', 'sha0', 'sha1', 'sha2', 'sha224', 'sha256', 'sha3', 'sha384',
  'sha512', 'shacal2', 'shake128', 'shake256', 'shiftJis', 'shiftKey', 'sigaba', 'simonSpeck',
  'simplesub', 'siphash', 'skein', 'skipCipher', 'skipjack', 'slidefair', 'sm3', 'sm4',
  'sm4Cmac', 'snefru', 'solitaire', 'sosemanuk', 'spiralMatrix', 'spoon', 'spritz', 'sqlBeautify',
  'ssdeep', 'sstiKeyword', 'stemBranch', 'strContrast', 'straddleCheckerboard', 'streebog', 'stringsExtract', 'stripHtmlTags',
  'stripHttpHeaders', 'swapCase', 'sysvSum', 'takeNthBytes', 'tapCode', 'tar', 'tea', 'textHead',
  'textIntConverter', 'textSort', 'textSplit', 'textTail', 'textUnique', 'textWrap', 'threeSquare', 'threefish',
  'tiger', 'toCamelCase', 'toHexContent', 'toKebabCase', 'toLowerCase', 'toSnakeCase', 'toUpperCase', 'trailerCarve',
  'trifid', 'trilitere', 'trithemius', 'trivium', 'twinHex', 'twofish', 'twosquare', 'type7',
  'typex', 'unicodeEscape', 'unitConv', 'unixPerms', 'unixTime', 'upc', 'url', 'urlDefang', 'urlQueryParse',
  'utf16', 'utf32', 'utf7', 'uuencode', 'varint', 'verhoeff', 'vic', 'vigenere',
  'vmpc', 'wabun', 'wasmParse', 'whirlpool', 'whirlpoolHash', 'whitespace', 'wordFreq', 'wordSpacingBits',
  'wubi', 'xianziCode', 'xmlMinify', 'xoodyakAead', 'xoodyakHash', 'xor', 'xorChecksum', 'xorNumberAdd',
  'xorStrings', 'xsalsa20', 'xtea', 'xxencode', 'xxhash', 'xxtea', 'yenc', 'yunying',
  'yygq', 'z85', 'zakoCode', 'zeckendorf', 'zeroChar', 'zeroWidth', 'zhengma', 'zipCommentExtract',
  'zipCreate', 'zipEntries', 'zipExtract', 'zipPseudoEncrypt', 'zipRepair', 'zlibCodec', 'zuc', 'zuc256',
  'zuc256Mac', 'zucEea3', 'zucEia3', 'zwTags', 'zwVarSel'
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
