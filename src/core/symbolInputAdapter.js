// Named image identities are kept separate from their legacy text carrier.
import { pigpenAlphabet } from "./pigpenVariants.js";
export function availableSymbols(definition, params = {}) {
  const list = definition.opId === 'scoutStick' && params.variant === 'samurai'
    ? definition.samuraiSymbols : definition.symbols;
  if (!Array.isArray(list)) throw new TypeError('No symbol alphabet for this variant');
  const alphabet = definition.opId === 'pigpen' ? pigpenAlphabet(params.variant) : null;
  return list.map((symbol, index) => ({ ...symbol, ...(alphabet ? { letter: alphabet[index] === '-' ? '' : alphabet[index] } : {}), disabled: symbol.disabled === true
    || alphabet?.[index] === '-'
    || definition.opId === 'dancingMen' && params.variant !== 'complete' && symbol.storyAllowed === false }));
}

export function serializeSymbolSequence(definition, sequence, params = {}) {
  if (!Array.isArray(sequence)) throw new TypeError('Symbol sequence must be an array');
  if (definition.opId === 'scoutStick') {
    if (!['classic', 'samurai'].includes(params.variant ?? 'classic')) throw new TypeError('Unknown stick-code variant');
    if (!['vh', 'hv'].includes(params.order ?? 'vh')) throw new TypeError('Unknown text stroke order');
  }
  const symbols = new Map(availableSymbols(definition, params).map(symbol => [symbol.id, symbol]));
  const tokens = [];
  for (const id of sequence) {
    if (id === '@space') {
      if (definition.opId === 'scoutStick') tokens.push('/');
      else if (definition.opId === 'dancingMen') tokens.push(' ');
      else throw new TypeError('This legacy carrier has no word-space adapter');
      continue;
    }
    const symbol = symbols.get(id);
    if (!symbol || symbol.disabled || typeof symbol.token !== 'string') throw new TypeError('Unsupported image symbol: ' + id);
    let token = symbol.token;
    if (definition.opId === 'scoutStick' && params.order === 'hv') token = [...token].reverse().join('');
    if (definition.opId === 'dancingMen' && symbol.flagged) token += ' ';
    tokens.push(token);
  }
  return definition.opId === 'dancingMen' ? tokens.join('').replace(/ +/g, ' ').trim() : tokens.join(' ');
}
