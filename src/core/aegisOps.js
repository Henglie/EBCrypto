import { register } from './registry.js';
import { bytesToHex, hexToBytes, decodeUtf8Lossless } from './bytesIo.js';
import { aegisSeal, aegisOpen, aegisMac } from './aegis.js';
import { AEGIS_VARIANTS } from './aegisVariants.js';

const MAX_BYTES = 1 << 20;
const EMPTY = new Uint8Array(0);
const encoder = new TextEncoder();
const text = (key, label, extra) => ({ key, label, type: 'text', default: '', ...extra });
const select = (key, label, defaultValue, options) => ({ key, label, type: 'select', default: defaultValue, options });

function parseHex(value, field, size) {
  if (value != null && typeof value !== 'string') throw new Error(`${field}: expected Hex text`);
  const clean = (value ?? '').trim();
  if (size !== undefined && clean.length !== size * 2) throw new Error(`${field}: expected ${size} bytes (Hex)`);
  if (clean.length > 2 * (MAX_BYTES + 32)) throw new Error(`${field}: input exceeds 1 MiB`);
  if (clean.length % 2 || /[^0-9a-f]/i.test(clean)) throw new Error(`${field}: invalid Hex`);
  return hexToBytes(clean);
}

function bodyBytes(input, params, decrypt) {
  if (params.rawBytes != null) {
    if (!(params.rawBytes instanceof Uint8Array)) throw new Error('Invalid byte input');
    if (params.rawBytes.byteLength > MAX_BYTES + (decrypt ? 32 : 0)) throw new Error('AEGIS input exceeds 1 MiB');
    return params.rawBytes;
  }
  if (decrypt || params.inputEnc === 'hex') return parseHex(input, decrypt ? 'Ciphertext + tag' : 'Input');
  if (params.inputEnc !== undefined && params.inputEnc !== 'utf8') throw new Error('Invalid input encoding');
  const value = String(input ?? '');
  if (value.length > MAX_BYTES) throw new Error('AEGIS input exceeds 1 MiB');
  return encoder.encode(value);
}

function associatedData(params, siv) {
  if (!siv || params.aadParts == null || params.aadParts === '') return parseHex(params.aad, 'AAD');
  if (params.aad != null && (typeof params.aad !== 'string' || params.aad.trim())) throw new Error('Use either AAD or AAD parts, not both');
  if (typeof params.aadParts !== 'string' || params.aadParts.length > 2 * MAX_BYTES + 4096) throw new Error('Invalid AAD parts');
  let parts;
  try { parts = JSON.parse(params.aadParts); } catch { throw new Error('AAD parts: expected a JSON array of Hex strings'); }
  if (!Array.isArray(parts) || parts.length > 1024 || parts.some(part => typeof part !== 'string')) {
    throw new Error('AAD parts: expected at most 1024 Hex strings');
  }
  return parts.map(part => parseHex(part, 'AAD part'));
}

function artifact(bytes, name, display = bytesToHex(bytes)) {
  return { text: display, files: [{ name: `${name}.bin`, mime: 'application/octet-stream', bytes }] };
}

function run(variant, mac, decrypt, input, params = {}) {
  const { keyBytes, siv } = variant;
  const size = params.tagBytes ?? '32';
  if (!['16', '32', 16, 32].includes(size) || (siv && Number(size) !== 32)) throw new Error('Invalid AEGIS tag length');
  const tagBytes = Number(size);
  if (siv && params.nonce != null && params.nonce !== '') throw new Error('AEGIS-256-SIV does not take a nonce');
  const nonce = siv ? EMPTY : parseHex(params.nonce, 'Nonce', keyBytes);
  const message = bodyBytes(input, params, decrypt);
  const aad = mac ? EMPTY : associatedData(params, siv);
  const key = parseHex(params.key, 'Key', keyBytes);
  try {
    if (mac) return artifact(aegisMac(variant.variant, key, nonce, message, tagBytes), `${variant.macId}-tag`);
    if (decrypt) {
      const split = message.length - tagBytes;
      if (split < 0) throw new Error('Ciphertext is shorter than the expected tag');
      const clear = aegisOpen(variant.variant, key, nonce, message.subarray(0, split), message.subarray(split), aad);
      const decoded = decodeUtf8Lossless(clear);
      return artifact(clear, `${variant.id}-plaintext`, decoded.ok ? decoded.text : bytesToHex(clear));
    }
    const { ciphertext, tag } = aegisSeal(variant.variant, key, nonce, message, aad, tagBytes);
    const combined = new Uint8Array(ciphertext.length + tag.length);
    combined.set(ciphertext);
    combined.set(tag, ciphertext.length);
    return artifact(combined, `${variant.id}-ciphertext`);
  } finally {
    key.fill(0);
  }
}

for (const variant of AEGIS_VARIANTS) {
  const { id, macId, label, keyBytes, siv } = variant;
  const params = [text('key', `密钥（Hex，${keyBytes} B）`, { sensitive: true, labelKey: `aegis.key${keyBytes}` })];
  if (!siv) params.push(text('nonce', `Nonce（Hex，${keyBytes} B）`, { labelKey: `aegis.nonce${keyBytes}` }));
  if (!siv) params.push({ ...select('tagBytes', '标签长度（字节）', '32', ['32', '16']), labelKey: 'aegis.tagBytes' });
  const io = { ...select('inputEnc', '明文格式', 'utf8', [{ value: 'utf8', label: 'UTF-8' }, { value: 'hex', label: 'Hex' }]), labelKey: 'aegis.inputEnc' };
  const common = { metadataVersion: 1, cat: 'modern', familyLabel: label, noAuto: true, acceptsBytes: true };
  register({
    ...common, id, family: 'aegis', name: `AEGIS-${label}`,
    desc: siv ? 'fzxx 兼容的确定性认证加密（非 RFC 10032）' : 'RFC 10032 附带关联数据的认证加密',
    actionKind: 'cipher', actionVerbs: { encode: 'encrypt', decode: 'decrypt' },
    tags: ['domain:cryptography', 'purpose:confidentiality', 'data:bytes'],
    params: [...params, text('aad', '关联数据（Hex）', { labelKey: 'aegis.aad' }),
      ...(siv ? [text('aadParts', '关联数据分段（Hex JSON）', { labelKey: 'aegis.aadParts', placeholder: '["00","0102"]' })] : []), io],
    encode: (input, p) => run(variant, false, false, input, p),
    decode: (input, p) => run(variant, false, true, input, p),
  });
  if (macId) register({
    ...common, id: macId, family: 'aegismac', name: `AEGISMAC-${label}`, desc: 'RFC 10032 消息认证码',
    actionKind: 'signature', actionVerbs: { run: 'sign' },
    tags: ['domain:cryptography', 'purpose:integrity', 'data:bytes'],
    params: [...params, { ...io, label: '消息格式', labelKey: 'aegis.macInputEnc' }], run: (input, p) => run(variant, true, false, input, p),
  });
}
