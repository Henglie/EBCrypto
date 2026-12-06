// Ciphertext representation belongs to the byte view; key/IV encodings stay
// with their own parameters. This declaration contains no operation ID table.
export const CIPHER_BYTE_PRESENTATION = {
  version: 1,
  input: {
    encode: { owner: 'view', defaultView: 'text', extraViews: ['base32'] },
    decode: { owner: 'view', defaultView: 'base64', parameter: 'outEnc', values: { base64: 'base64', hex: 'hex' }, extraViews: ['base32'] },
  },
  output: {
    encode: { owner: 'view', defaultView: 'base64', parameter: 'outEnc', values: { base64: 'base64', hex: 'hex' }, extraViews: ['base32'] },
    decode: { owner: 'view', defaultView: 'text', extraViews: ['base32'] },
  },
};
