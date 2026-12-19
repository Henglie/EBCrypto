import { AEGIS_VARIANTS } from '../aegisVariants.js';

const RFC = 'https://www.rfc-editor.org/rfc/rfc10032.html';
const SIV = 'https://github.com/fzxx/AEGIS/blob/5e5dfdc177c2e846d847c9a08702f324093bd84da46865944049282defb8bfc2/siv.go';
const tag128 = ['c2b879a67def9d74e6c14f708bbcc9b4', '63117dc57756e402819a82e13eca8379', '5bef762d0947c00455b97bb3af30dfa3',
  'e3def978a0f054afd1e761d7553afba3', '62cdbab084c83dacdb945bb446f049c8', '3b7fee6cee7bf17888ad11ed2397beb4'];
const mac128 = ['d3f09b2842ad301687d6902c921d7818', '6873ee34e6b5c59143b6d35c5e4f2c6e', 'c45a98fd9ab8956ce616eb008cfe4e53',
  'c08e20cfc56f27195a46c9cef5c162d4', 'fb319cb6dd728a764606fb14d37f2a5e', 'a51f9bc5beae60cce77f0dbc60761edd'];

export function aegisEdu(en) {
  const entries = {};
  const sequential = (count, start = 0) => Array.from({ length: count }, (_, i) => (i + start).toString(16).padStart(2, '0')).join('');
  AEGIS_VARIANTS.forEach(({ id, macId, label, keyBytes, rate, siv }, index) => {
    const name = `AEGIS-${label}`;
    const mac = `AEGISMAC-${label}`;
    const modes = labels => labels.map(word => `${name} ${word}`);
    const macModes = labels => labels.map(word => `${mac} ${word}`);
    const originalKey = '10010000000000000000000000000000' + '00'.repeat(keyBytes - 16);
    const originalNonce = '10000200000000000000000000000000' + '00'.repeat(keyBytes - 16);
    const exampleParams = siv ? {
      key: Array.from({ length: 64 }, (_, i) => ((11 * i + 1) & 255).toString(16).padStart(2, '0')).join(''), aad: '4145474953', inputEnc: 'hex',
    } : { key: label.includes('X') ? sequential(keyBytes) : originalKey,
      nonce: label.includes('X') ? sequential(keyBytes, 16) : originalNonce, tagBytes: '16', inputEnc: 'hex' };
    const example = (input, out, direction, params) => ({ in: input, out,
      param: Object.entries(params).map(([key, value]) => `${key}=${value}`).join(', '), run: { dir: direction, params, match: 'exact' } });
    entries[id] = {
      what: siv ? (en ? `${name} is the deterministic authenticated cipher implemented by [fzxx/AEGIS](${SIV}). It is not defined in RFC 10032.`
        : `${name} 是 [fzxx/AEGIS](${SIV}) 实现的确定性认证加密构造，不属于 RFC 10032。`)
        : (en ? `${name} is an authenticated cipher defined in [RFC 10032](${RFC}). It hides plaintext and authenticates both ciphertext and associated data.`
          : `${name} 是 [RFC 10032](${RFC}) 描述的认证加密变体，保护明文，并同时验证密文与关联数据。`),
      principle: siv ? (en ? 'The first 32 key bytes compute an AEGISMAC-256 synthetic tag from length-prefixed associated data and plaintext. The second 32 bytes use the tag as the AEGIS-256 keystream nonce.'
        : '密钥前 32 字节用 AEGISMAC-256 认证带长度前缀的关联数据分段及明文；后 32 字节以合成标签作为 AEGIS-256 密钥流的 nonce。')
        : (en ? `An AES round updates the AEGIS state, absorbing ${rate} bytes per full step. Finalization binds the bit lengths of both inputs; parallel variants use distinct lane contexts.`
          : `使用 AES 轮函数更新状态，完整数据块每步吸收 ${rate} 字节。收尾时绑定关联数据和消息的位长；并行版本用不同上下文区分各支路。`),
      formulas: [{ tex: '(C,T)=\\operatorname{Seal}_K(A,P)\\,,\\quad \\mathrm{output}=C\\mathbin\\Vert T',
        caption: en ? 'Schematic: AAD A and plaintext P produce ciphertext C and tag T (ordinary variants also take a nonce).' : '示意：以关联数据 A 与明文 P 产生密文 C 和标签 T（普通变体另接收 nonce）。' }],
      usage: (en ? `Enter a ${keyBytes}-byte Hex key. Encrypt UTF-8 or Hex input; paste Hex \`ciphertext || tag\` or import its raw bytes to decrypt. With both directions, AAD is optional Hex and must match. The input and AAD budget totals 1 MiB. `
        : `输入 ${keyBytes} 字节 Hex 密钥。加密支持 UTF-8 或 Hex，解密粘贴 Hex \`密文 || 标签\` 或导入原始字节。两方向的关联数据可留空，填写时须完全一致。输入与关联数据合计限 1 MiB。`)
        + (siv ? (en ? 'No nonce, fixed 32-byte tag. Optional ordered JSON array of Hex strings preserves part boundaries; use it instead of the single AAD field. `[]` and `[""]` differ. Repeated inputs under the same key reveal message equality.'
          : '不填 nonce，标签固定 32 字节。分段关联数据填写按序排列的 Hex 字符串 JSON 数组，与单段字段二选一。`[]` 和 `[""]` 不相同。同一密钥下重复输入会暴露消息相等关系。')
          : (en ? `Enter a ${keyBytes}-byte Hex nonce and select a 16- or 32-byte tag (default 32). Never reuse a nonce with the same key.` : `填写 ${keyBytes} 字节 Hex nonce，标签可选 16 或 32 字节（默认 32）。同一密钥下不要复用 nonce。`)),
      security: siv ? (en ? 'Use only for compatibility with the linked construction. With empty plaintext, the tag does not bind the encryption half of the key.' : '仅按所链接构造做互通。明文为空时，标签不绑定密钥中负责加密的后半部分。')
        : (en ? 'Never reuse a nonce with the same key. Failed authentication releases no plaintext.' : '同一密钥下不得重复使用 nonce。认证失败不会给出明文。'),
      examples: [example(siv ? '53495620666978656420616e73776572' : '', siv ? '55e27e99500bcb5bd37595d9da7a307538f695052ce54ed7612673e8ed7c362478bf8527fb0fe5c34b3a415cd5245c1b' : tag128[index], 'encode', exampleParams)],
      aka: [name, `${name} AEAD`, ...modes(['authenticated encryption', 'authentication tag', 'ciphertext tag', 'decrypt verify', '认证加密', '关联数据加密', '密文验签', siv ? 'fzxx 兼容' : 'RFC 10032', siv ? 'deterministic SIV' : 'nonce 加密'])],
    };
    if (!macId) return;
    entries[macId] = {
      what: en ? `${mac} computes a keyed message authentication tag under [RFC 10032](${RFC}#section-8). It does not encrypt the message.`
        : `${mac} 按 [RFC 10032](${RFC}#section-8) 生成带密钥的消息认证标签，不加密消息。`,
      principle: en ? `The message is absorbed into the AEGIS state in ${rate}-byte blocks. Finalization authenticates its bit length; X variants combine per-lane tags in lane zero.`
        : `消息按 ${rate} 字节的块吸收到 AEGIS 状态；收尾绑定输入位长，X 变体将各支路的标签吸收到第 0 支路。`,
      formulas: [{ tex: 'T=\\operatorname{MAC}_{K,N}(M)\\,,\\quad |T|\\in\\{128,256\\}\\text{ bits}', caption: en ? 'Keyed tag' : '有密钥的消息标签' }],
      usage: en ? `Supply a ${keyBytes}-byte Hex key, ${keyBytes}-byte Hex nonce and 16- or 32-byte output length. Input accepts UTF-8, Hex or a byte file up to 1 MiB. Copy Hex or download the raw tag.`
        : `密钥、nonce 均为 ${keyBytes} 字节 Hex，标签为 16 或 32 字节。输入可用 UTF-8、Hex 或原始文件，限 1 MiB；可复制 Hex 或下载原始标签。`,
      security: en ? 'Use different keys for MAC and encryption. Do not use a MAC tag as a hash or derived key.' : 'MAC 与加密应使用不同密钥，不把标签当作普通哈希或派生密钥。',
      examples: [example(sequential(35), mac128[index], 'run', { key: originalKey, nonce: originalNonce, tagBytes: '16', inputEnc: 'hex' })],
      aka: [mac, ...macModes(['keyed MAC', 'message authentication code', 'RFC 10032', 'tag generation', 'symmetric authentication', '完整性认证', '消息认证码', '密钥标签', '生成认证码'])],
    };
  });
  return entries;
}

export default aegisEdu(false);
