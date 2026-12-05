import { bytesToHex, bytesToB64, decodeUtf8Lossless } from './bytesIo.js';

// File selection is a UI concern; this contract only decodes supplied bytes.
export const PARAMETER_FILE_LIMIT = 1024 * 1024;
const fail = code => { throw Object.assign(new Error(code), { code }); };
const TEXT_TYPES = new Set(['text', 'password', 'textarea']);

export function parameterFilePolicy(descriptor) {
  if (!descriptor || !TEXT_TYPES.has(descriptor.type || 'text')) return null;
  const declared = descriptor.fileImport;
  if (declared === false) return null;
  // A text parameter already accepts arbitrary pasted text. File import has
  // the same contract, with strict UTF-8 and a bounded size. Only an explicit
  // descriptor can enable raw bytes or stronger format-specific validation.
  if (declared == null) return { version: 1, format: 'text', maxBytes: PARAMETER_FILE_LIMIT };
  if (declared.version !== 1 || !['text', 'json', 'pem'].includes(declared.format)
    || !Number.isSafeInteger(declared.maxBytes) || declared.maxBytes < 1 || declared.maxBytes > PARAMETER_FILE_LIMIT
    || (declared.rawEncodingParam !== undefined && (typeof declared.rawEncodingParam !== 'string' || !declared.rawEncodingParam))
    || (declared.pemLabels !== undefined && (!Array.isArray(declared.pemLabels) || declared.pemLabels.some(x => typeof x !== 'string' || !x)))
    || (declared.rawByteLengths !== undefined && (!Array.isArray(declared.rawByteLengths) || !declared.rawByteLengths.length
      || declared.rawByteLengths.some(x => !Number.isSafeInteger(x) || x < 1)))) fail('PARAM_FILE_POLICY');
  return { ...declared };
}

/** Text preserves BOM/whitespace. Raw bytes are an explicit separate action
 * encoded losslessly for the existing parameter consumer, without changing its
 * encoding selector or storing a parallel hidden value. */
export function decodeParameterFile(bytes, policy, { mode = 'text', encoding = 'utf8', multiline = true } = {}) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (!policy || data.byteLength > policy.maxBytes) fail('PARAM_FILE_SIZE');
  if (!['text', 'raw'].includes(mode) || (mode === 'raw' && !policy.rawEncodingParam)) fail('PARAM_FILE_MODE');
  if (mode === 'raw' && policy.rawByteLengths && !policy.rawByteLengths.includes(data.byteLength)) fail('PARAM_FILE_RAW_SIZE');
  let text;
  if (mode === 'raw' && encoding === 'hex') text = bytesToHex(data);
  else if (mode === 'raw' && encoding === 'base64') text = bytesToB64(data);
  else if (mode === 'raw' && encoding === 'latin1') {
    text = '';
    for (let i = 0; i < data.length; i += 4096) text += String.fromCharCode(...data.subarray(i, i + 4096));
  } else {
    if (mode === 'raw' && encoding !== 'utf8') fail('PARAM_FILE_ENCODING');
    const decoded = decodeUtf8Lossless(data);
    if (!decoded.ok) fail('PARAM_FILE_UTF8');
    text = decoded.text;
  }
  // Native single-line inputs strip line breaks; reject before losing bytes.
  if (!multiline && /[\r\n]/.test(text)) fail('PARAM_FILE_SINGLE_LINE');
  if (mode === 'text' && policy.format === 'json') {
    try { const value = JSON.parse(text.replace(/^\uFEFF/, '')); if (!value || typeof value !== 'object' || Array.isArray(value)) fail('PARAM_FILE_JSON'); }
    catch { fail('PARAM_FILE_JSON'); }
  }
  if (mode === 'text' && policy.format === 'pem') {
    const pattern = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/g;
    const blocks = [...text.matchAll(pattern)];
    if (!blocks.length || text.replace(pattern, '').trim() !== '' || blocks.some(block => {
      const body = block[2].replace(/\s/g, '');
      return !body || !/^[A-Za-z0-9+/]+={0,2}$/.test(body) || body.length % 4 !== 0
        || (Array.isArray(policy.pemLabels) && !policy.pemLabels.includes(block[1]));
    })) fail('PARAM_FILE_PEM');
  }
  return text;
}
