// Complete representation domains stay with the operation when a generic
// byte view cannot express their Latin-1, UTF-16 or automatic-input semantics.
import { inputBytes } from './inputContract.js';

const operation = parameter => ({ owner: 'operation', defaultView: 'text', parameter });
const view = () => ({ owner: 'view', defaultView: 'text' });
export const BLOCK_REPRESENTATION = {
  version: 1,
  input: { encode: view(), decode: operation('outEnc') },
  output: { encode: operation('outEnc'), decode: view() },
};
export const EXPLICIT_STREAM_REPRESENTATION = {
  version: 1,
  input: { encode: operation('inEnc'), decode: operation('inEnc') },
  output: { encode: operation('outEnc'), decode: view() },
};
export const PAIRED_REPRESENTATION = {
  version: 1,
  input: { encode: operation('inEnc'), decode: operation('outEnc') },
  output: { encode: operation('outEnc'), decode: operation('inEnc') },
};

// The parsing callback uses the algorithm's own codec. Once bytes are present,
// a display string is never used to guess that those bytes need decoding again.
export function cipherByteEntry(fn, parseText, decoded = false) {
  return (text, params = {}) => {
    const bytes = params.rawBytes != null ? inputBytes(params.rawBytes)
      : parseText ? parseText(String(text ?? ''), params) : null;
    const result = fn(bytes === null ? text : '', bytes === null ? params : { ...params, rawBytes: bytes });
    if (!decoded) return result;
    // Only wrap decoders whose result comes from finishBytesDecode: successful
    // UTF-8 is lossless, otherwise its single file contains the original bytes.
    if (typeof result === 'string') return { text: result, bytes: new TextEncoder().encode(result) };
    if (result?.bytes) return result;
    if (result?.files?.length === 1 && result.files[0].bytes) return { ...result, bytes: inputBytes(result.files[0].bytes) };
    return result;
  };
}
