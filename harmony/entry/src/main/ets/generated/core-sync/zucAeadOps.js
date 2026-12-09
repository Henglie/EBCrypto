// ZUC-128 authenticated encryption, GM/T 0001.4-2024 §§6–7.
import { register } from './registry.js';
import { hexToBytes, bytesToHex, finishBytesDecode } from './bytesIo.js';
import { zucGxmEncrypt, zucGxmDecrypt, zucMurEncrypt, zucMurDecrypt } from './zucAead.js';

function integer(value, name) {
  if (value === undefined || value === null || value === '') return undefined;
  const n = typeof value === 'number' ? value : /^\d+$/.test(value) ? Number(value) : NaN;
  if (!Number.isSafeInteger(n) || n < 0) throw new Error(`${name}: expected a nonnegative integer`);
  return n;
}
function raw(p) {
  if (p.rawBytes == null) return null;
  return p.rawBytes instanceof Uint8Array ? p.rawBytes : new Uint8Array(p.rawBytes);
}
function params(mur) {
  return [
    { key: 'key', label: mur ? 'K1（hex）' : 'K（hex）', type: 'text', sensitive: true, default: '', placeholder: '16 bytes / 32 hex' },
    ...(mur ? [{ key: 'key2', label: 'K2（hex）', type: 'text', sensitive: true, default: '', placeholder: '16 bytes / 32 hex' }] : []),
    { key: 'h', label: 'H（hex）', type: 'text', sensitive: true, default: '', placeholder: '16 bytes / 32 hex' },
    { key: 'iv', label: 'IV（hex）', type: 'text', default: '', placeholder: '16 bytes / 32 hex' },
    { key: 'aad', label: 'AAD（hex）', type: 'textarea', default: '' },
    { key: 'tagBits', label: 'tag 位数', labelKey: 'param.zucAead.tagBits', type: 'number', default: 128, min: 1, max: 128 },
    { key: 'dataBits', label: '载荷有效位数（空为全部）', labelKey: 'param.zucAead.dataBits', type: 'text', default: '' },
    { key: 'aadBits', label: 'AAD 有效位数（空为全部）', labelKey: 'param.zucAead.aadBits', type: 'text', default: '' },
    { key: 'tag', label: '独立 tag（hex，解密可选）', labelKey: 'param.zucAead.tag', type: 'text', default: '' },
  ];
}
for (const mur of [false, true]) {
  const id = mur ? 'zucMur' : 'zucGxm';
  register({
    id, cat: 'stream', family: 'zuc', familyLabel: mur ? 'MUR' : 'GXM',
    name: mur ? 'ZUC-MUR 鉴别式加密' : 'ZUC-GXM 鉴别式加密',
    desc: mur ? 'GM/T 0001.4-2024，可复用 IV 的鉴别式加密；独立 H/K1/K2，认证通过才输出明文' : 'GM/T 0001.4-2024，要求 IV 不重复的鉴别式加密；独立 H/K，支持 AAD 与位级输入',
    acceptsBytes: true, metadataVersion: 1, actionKind: 'cipher',
    actionVerbs: { encode: 'encrypt', decode: 'decrypt' },
    tags: ['domain:cryptography', 'purpose:confidentiality', 'data:bytes'],
    params: params(mur),
    encode(text, p) {
      const data = raw(p) || new TextEncoder().encode(text);
      const options = { tagBits: integer(p.tagBits, 'tagBits'), dataBits: integer(p.dataBits, 'dataBits'), aadBits: integer(p.aadBits, 'aadBits') };
      const args = [data, hexToBytes(p.key || ''), ...(mur ? [hexToBytes(p.key2 || '')] : []), hexToBytes(p.iv || ''), hexToBytes(p.h || ''), hexToBytes(p.aad || ''), options];
      const result = (mur ? zucMurEncrypt : zucGxmEncrypt)(...args);
      const bytes = new Uint8Array(result.ciphertext.length + result.tag.length);
      bytes.set(result.ciphertext); bytes.set(result.tag, result.ciphertext.length);
      return { text: bytesToHex(bytes), bytes, bitLength: result.bitLength, tagBits: result.tagBits };
    },
    decode(text, p) {
      let data = raw(p);
      // A string-protocol input can also carry a byte-identical text view.
      if (data) {
        const t = new TextEncoder().encode(text);
        if (t.length === data.length && t.every((b, i) => b === data[i])) data = null;
      }
      data ||= hexToBytes(text);
      const tagBits = integer(p.tagBits, 'tagBits') ?? 128;
      if (tagBits < 1 || tagBits > 128) throw new Error('tagBits must be in 1..128');
      const size = Math.ceil(tagBits / 8);
      const separate = p.tag != null && String(p.tag).trim() !== '';
      if (!separate && data.length < size) throw new Error('ZUC AEAD ciphertext is shorter than its tag');
      const tag = separate ? hexToBytes(p.tag) : data.subarray(data.length - size);
      const ciphertext = separate ? data : data.subarray(0, data.length - size);
      const options = { tagBits, dataBits: integer(p.dataBits, 'dataBits'), aadBits: integer(p.aadBits, 'aadBits') };
      const args = [ciphertext, tag, hexToBytes(p.key || ''), ...(mur ? [hexToBytes(p.key2 || '')] : []), hexToBytes(p.iv || ''), hexToBytes(p.h || ''), hexToBytes(p.aad || ''), options];
      const bytes = (mur ? zucMurDecrypt : zucGxmDecrypt)(...args);
      const decoded = finishBytesDecode(bytes);
      return { ...(typeof decoded === 'string' ? { text: decoded } : decoded), bytes, bitLength: options.dataBits ?? bytes.length * 8 };
    },
  });
}
