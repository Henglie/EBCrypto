// Ed448 seed expansion and public keys: RFC 8032 §§5.2.5 and 7.4.
// The private key is a 57-byte seed, not an X448 scalar or an encoded point.
import { register } from './registry.js';
import { randomBytes } from './randSource.js';
import { secretToPublic } from './ed448x448.js';

function seedBytes(value) {
  if (!(value instanceof Uint8Array) || value.length !== 57) {
    throw new Error('Ed448 seed must be exactly 57 bytes');
  }
  return value.slice();
}
function hex(bytes) { return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join(''); }

export function deriveEd448KeyPair(seed) {
  const privateSeed = seedBytes(seed);
  return { privateSeed, publicKey: secretToPublic(privateSeed) };
}

export function generateEd448KeyPair(seedHex = '') {
  if (typeof seedHex !== 'string') throw new Error('Ed448 seed must be hexadecimal text');
  const normalized = seedHex.trim().replace(/^0x/i, '').replace(/\s/g, '');
  let seed;
  if (!seedHex.trim()) seed = randomBytes(57);
  else {
    if (!/^[0-9a-fA-F]{114}$/.test(normalized)) throw new Error('Ed448 seed must contain exactly 114 hexadecimal digits');
    seed = Uint8Array.from(normalized.match(/../g), byte => parseInt(byte, 16));
  }
  return deriveEd448KeyPair(seed);
}

register({
  id: 'ed448KeyGen',
  metadataVersion: 1,
  actionKind: 'generate',
  actionVerbs: { run: 'generateKeyPair' },
  tags: ['domain:cryptography', 'purpose:key-generation', 'data:bytes'],
  cat: 'asym', family: 'ed448', familyLabel: 'keygen', io: 'none',
  name: 'Ed448 密钥生成',
  desc: 'RFC 8032 Ed448 密钥对：57 字节私钥种子经 SHAKE256 展开后生成 57 字节公钥；留空使用统一随机源。种子与公钥分别下载，兼容 Ed448 签名和验签入口。',
  aka: ['Ed448 key generation', 'Ed448 key pair', 'Ed448 seed', 'Ed448 public key derivation', 'Ed448 private seed', 'Ed448 密钥生成', 'Ed448 公钥推导', 'Ed448 私钥种子', 'RFC 8032 Ed448 keygen', 'SHAKE256 Ed448 expansion', 'Goldilocks EdDSA keys', 'Ed448 57-byte keys'],
  params: [{ key: 'priv', type: 'text', sensitive: true, default: '', label: '私钥种子（57B hex，留空随机生成）', labelKey: 'op.ed448KeyGen.param.priv' }],
  outputPorts: {
    version: 1,
    ports: [
      { key: 'summary', source: 'json', format: 'json', label: '密钥摘要 JSON' },
      { key: 'publicKey', source: 'json', path: ['publicKeyHex'], format: 'text', label: '公钥 (57B hex)' },
      { key: 'privateKey', source: 'json', path: ['privateSeedHex'], format: 'text', label: '私钥种子 (57B hex)' },
      { key: 'status', source: 'status', format: 'text', label: '执行状态' },
    ],
  },
  run(_text, params = {}) {
    const pair = generateEd448KeyPair(params.priv === undefined ? '' : params.priv);
    const privateHex = hex(pair.privateSeed), publicHex = hex(pair.publicKey);
    return {
      status: 'ok',
      text: 'Ed448 (RFC 8032)\nPrivate seed (57B hex): ' + privateHex + '\nPublic key (57B hex): ' + publicHex,
      json: { curve: 'Ed448', privateSeedHex: privateHex, publicKeyHex: publicHex },
      files: [
        { name: 'ed448-private-seed.bin', mime: 'application/octet-stream', bytes: pair.privateSeed },
        { name: 'ed448-public-key.bin', mime: 'application/octet-stream', bytes: pair.publicKey },
      ],
    };
  },
});
