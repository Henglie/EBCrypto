// Published Pigpen layouts: https://www.dcode.fr/pigpen-cipher (variants 0–8).
// Entries map the original 26 glyph positions to letters. A dash is an
// unassigned glyph, not a character to silently substitute or invent.
export const PIGPEN_VARIANTS = Object.freeze([
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  'ABCDEFGHIJKLMNOPQRSTVUWXZY',
  'ABCDEFGHINOPQRSTUVJKLMWXYZ',
  'NOPQRSTUVWXYZABCDEFGHIJKLM',
  'IJKLMNOPQRSTUVWXYZABCDEFGH',
  'ACEGIKMOQBDFHJLNPRSUWYTVXZ',
  'ACEGIKMOQBDFHJLNPRSUYWTVZX',
  'ABCDEFGHILMNOPRSTV--------',
  'BDFHJLNPRACEGIKMOQT-V-S-U-',
]);

export function pigpenAlphabet(variant = '0') {
  const id = String(variant);
  if (!/^[0-8]$/.test(id)) throw new TypeError('Unknown Pigpen variant');
  return PIGPEN_VARIANTS[Number(id)];
}

const tokens = Object.freeze(Array.from({length:26},(_,index)=>index<9?'1'+String.fromCharCode(65+index):index<18?'2'+String.fromCharCode(65+index-9):'3'+String.fromCharCode(65+index-18)));
export function encodePigpen(text, params = {}) {
  const alphabet=pigpenAlphabet(params.variant);
  return [...String(text).toUpperCase()].map(letter=>{
    if(!/^[A-Z]$/.test(letter)) return letter;
    const index=alphabet.indexOf(letter);
    if(index<0)throw new Error('The selected Pigpen alphabet does not define '+letter);
    return tokens[index];
  }).join(' ');
}

export function decodePigpen(text, params = {}) {
  const alphabet=pigpenAlphabet(params.variant);
  return String(text).trim().split(/[\s,;]+/).filter(Boolean).map(token=>{
    const index=tokens.indexOf(token.toUpperCase());
    if(index<0)return token;
    const letter=alphabet[index];
    if(letter==='-')throw new Error('The selected Pigpen alphabet does not assign glyph '+token);
    return letter;
  }).join('');
}
