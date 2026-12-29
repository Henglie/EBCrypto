import { AEGIS_VARIANTS } from '../core/aegisVariants.js';

export function aegisStrings(en) {
  const entries = {
    'fam.name.aegis': 'AEGIS', 'fam.name.aegismac': 'AEGISMAC',
    'aegis.tagBytes': en ? 'Tag length (bytes)' : '标签长度（字节）',
    'aegis.inputEnc': en ? 'Plaintext format' : '明文格式',
    'aegis.macInputEnc': en ? 'Message format' : '消息格式',
    'aegis.aad': en ? 'Associated data (Hex)' : '关联数据（Hex）',
    'aegis.aadParts': en ? 'Associated data parts (JSON array of Hex strings)' : '关联数据分段（Hex JSON）',
  };
  for (const { id, macId, label, keyBytes, siv } of AEGIS_VARIANTS) {
    entries[`aegis.key${keyBytes}`] = en ? `Key (Hex, ${keyBytes} B)` : `密钥（Hex，${keyBytes} B）`;
    entries[`op.${id}.name`] = `AEGIS-${label}`;
    entries[`op.${id}.desc`] = siv
      ? (en ? 'Deterministic authenticated encryption compatible with fzxx/AEGIS; outside RFC 10032' : '兼容 fzxx/AEGIS 的确定性认证加密（非 RFC 10032）')
      : (en ? 'RFC 10032 authenticated encryption with associated data' : 'RFC 10032 附带关联数据的认证加密');
    if (!macId) continue;
    entries[`aegis.nonce${keyBytes}`] = en ? `Nonce (Hex, ${keyBytes} B)` : `Nonce（Hex，${keyBytes} B）`;
    entries[`op.${macId}.name`] = `AEGISMAC-${label}`;
    entries[`op.${macId}.desc`] = en ? 'RFC 10032 keyed message authentication code' : 'RFC 10032 消息认证码';
  }
  return entries;
}
