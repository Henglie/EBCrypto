// Named image identities are kept separate from their legacy text carrier.
import { pigpenAlphabet } from "./pigpenVariants.js";

export function availableSymbols(definition, params = {}) {
  let list = definition.symbols;
  if (definition.opId === 'scoutStick' && params.variant === 'samurai') {
    list = definition.samuraiSymbols;
  } else if (definition.variantParam && definition.variants && typeof definition.variants === 'object') {
    const chosen = params[definition.variantParam];
    if (chosen && Array.isArray(definition.variants[chosen])) {
      list = definition.variants[chosen];
    } else if (definition.defaultVariant && Array.isArray(definition.variants[definition.defaultVariant])) {
      list = definition.variants[definition.defaultVariant];
    } else {
      const firstKey = Object.keys(definition.variants)[0];
      list = (firstKey && definition.variants[firstKey]) || definition.symbols;
    }
  } else if (definition.opId === 'occult' && definition.alphabets) {
    list = definition.alphabets[params.alphabet || 'theban'] || definition.symbols;
  }
  if (!Array.isArray(list)) throw new TypeError('No symbol alphabet for this variant');
  const alphabet = definition.opId === 'pigpen' ? pigpenAlphabet(params.variant) : null;
  return list.map((symbol, index) => {
    let token = symbol.token;
    if (definition.opId === 'mayaNumerals' && params.form === 'dotbar' && typeof symbol.dotbarToken === 'string') {
      token = symbol.dotbarToken;
    } else if (definition.opId === 'babylonianNumerals' && params.form === 'ascii' && typeof symbol.asciiToken === 'string') {
      token = symbol.asciiToken;
    } else if (definition.opId === 'wingdings' && params.mode === 'pua' && typeof symbol.puaToken === 'string') {
      token = symbol.puaToken;
    }
    return {
      ...symbol,
      token,
      ...(alphabet ? { letter: alphabet[index] === '-' ? '' : alphabet[index] } : {}),
      disabled: symbol.disabled === true
        || alphabet?.[index] === '-'
        || (definition.opId === 'dancingMen' && params.variant !== 'complete' && symbol.storyAllowed === false)
        || (definition.opId === 'marineFlags' && params.substitute === false && symbol.substituteFlag === true),
    };
  });
}

export function serializeSymbolSequence(definition, sequence, params = {}) {
  if (!Array.isArray(sequence)) throw new TypeError('Symbol sequence must be an array');
  if (definition.opId === 'scoutStick') {
    if (!['classic', 'samurai'].includes(params.variant ?? 'classic')) throw new TypeError('Unknown stick-code variant');
    if (!['vh', 'hv'].includes(params.order ?? 'vh')) throw new TypeError('Unknown text stroke order');
  }
  const symbols = new Map(availableSymbols(definition, params).map(symbol => [symbol.id, symbol]));
  if (definition.serializedRepresentation === 'seven-segment-3row') {
    const selected = [];
    for (const id of sequence) {
      if (id === '@space') throw new TypeError('This legacy carrier has no word-space adapter');
      const symbol = symbols.get(id);
      if (!symbol || symbol.disabled || !Array.isArray(symbol.rows)) throw new TypeError('Unsupported image symbol: ' + id);
      selected.push(symbol);
    }
    if (!selected.length) return '';
    return [0, 1, 2].map(r => selected.map(s => s.rows[r]).join(' ').trimEnd()).join('\n');
  }
  const tokens = [];
  for (const id of sequence) {
    if (id === '@space') {
      if (definition.opId === 'scoutStick') tokens.push('/');
      else if (definition.opId === 'dancingMen') tokens.push(' ');
      else if (definition.opId === 'wingdings' && params.mode === 'pua') tokens.push('\uF020');
      else if (definition.supportsSpace) tokens.push(definition.spaceToken ?? ' ');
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
  if (definition.opId === 'dancingMen' || definition.serializedRepresentation === 'concatenated-tokens') {
    return tokens.join('').replace(/ +/g, ' ').trim();
  }
  return tokens.join(' ');
}
