// Pure symbol-input adapter: visual symbol palettes, bidirectional serialization,
// reverse parsing, and pictorial output resolution. Zero DOM or UI dependencies.
import { pigpenAlphabet } from "./pigpenVariants.js";

const NUMERIC_ENCODE_OPS = new Set([
  'mayaNumerals',
  'babylonianNumerals',
  'egyptianNumerals',
  'dcode-extras-2026-10/sym-kaktovik-uni',
  'dcode-extras-2026-10/num-kaktovik',
  'dcode-extras-2026-10/num-tally',
  'dcode-extras-2026-10/num-cistercian',
  'dcode-extras-2026-10/num-bibi',
]);

const SPACE_TOKEN_ENCODE_OPS = new Set([
  'astroSymbols',
  'dcode-extras-2026-10/sym-hexagram',
  'dcode-extras-2026-10/e3-staff',
]);

export function availableSymbols(definition, params = {}, direction = 'decode') {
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
    const disabled = symbol.disabled === true
      || alphabet?.[index] === '-'
      || (definition.opId === 'dancingMen' && params.variant !== 'complete' && symbol.storyAllowed === false)
      || (definition.opId === 'dancingMen' && params.flags === 'noflag' && symbol.flagged === true)
      || (definition.opId === 'marineFlags' && (params.substitute === false || direction === 'encode') && symbol.substituteFlag === true);
    return {
      ...symbol,
      token,
      ...(alphabet ? { letter: alphabet[index] === '-' ? '' : alphabet[index] } : {}),
      disabled,
    };
  });
}

export function supportsSpaceInput(definition, params = {}, direction = 'decode') {
  if (direction === 'encode') {
    if (definition.opId === 'babylonianNumerals') return true;
    if (NUMERIC_ENCODE_OPS.has(definition.opId)) return false;
    if (definition.opId === 'dcode-extras-2026-10/num-sevenseg') return false;
    if (definition.opId === 'dcode-extras-2026-10/sym-hexagram' || definition.opId === 'dcode-extras-2026-10/e3-staff') return false;
    return Boolean(
      definition.supportsSpace
      || ['scoutStick', 'dancingMen', 'astroSymbols', 'clockCipher'].includes(definition.opId),
    );
  }
  return Boolean(
    definition.supportsSpace
    || ['scoutStick', 'dancingMen', 'astroSymbols', 'babylonianNumerals'].includes(definition.opId),
  );
}

export function spaceButtonLabel(definition, locale = 'zh') {
  if (locale === 'en') return definition.spaceLabelEn || 'Word space';
  return definition.spaceLabel || '词间空格';
}

export function getEncodeUnit(definition, symbol, params = {}) {
  if (!symbol) return '';
  const opId = definition.opId;
  const letter = typeof symbol.letter === 'string' ? symbol.letter : '';
  if (opId === 'occult' && (params.alphabet === 'celestial' || params.alphabet === 'malachim')) {
    const m = /\(([A-Z])/.exec(letter);
    return m ? m[1] : letter;
  }
  if (opId === 'dcode-extras-2026-10/sym-klingon') {
    return letter === 'I' ? 'i' : letter;
  }
  if (opId === 'clockCipher') {
    return letter.replace(/\s*\([^)]*\)$/, '');
  }
  if (opId === 'astroSymbols') {
    return letter.replace(/\s*\([^)]*\)$/, '').trim();
  }
  if (opId === 'futhark') {
    return letter.replace(/\([^)]*\)$/, '');
  }
  if (opId === 'dcode-extras-2026-10/d1-mirror-digits') {
    return letter.replace(/\s*\([^)]*\)$/, '').trim();
  }
  if (opId === 'dcode-extras-2026-10/sym-hexagram') {
    const n = parseInt(letter, 10);
    return Number.isFinite(n) ? String(n) : '';
  }
  if (opId === 'dcode-extras-2026-10/e3-staff') {
    return typeof symbol.token === 'string' ? symbol.token : letter;
  }
  return letter;
}

function groupBabylonianPlaces(sequence, symMap) {
  const places = [];
  let cur = [];
  let curVal = 0;
  const flush = () => {
    if (cur.length) {
      places.push({ syms: cur, value: curVal });
      cur = [];
      curVal = 0;
    }
  };
  for (const id of sequence) {
    if (id === '@space') {
      flush();
      continue;
    }
    const sym = symMap.get(id);
    if (!sym || sym.disabled || typeof sym.token !== 'string') {
      throw new TypeError('Unsupported image symbol: ' + id);
    }
    const val = Number(sym.letter);
    if (val === 0) {
      flush();
      places.push({ syms: [sym], value: 0 });
      continue;
    }
    if (cur.length && curVal + val > 59) flush();
    cur.push(sym);
    curVal += val;
  }
  flush();
  // Drop redundant leading 0 places when followed by a non-zero place so 0 + digit never crashes decode.
  while (places.length > 1 && places[0].value === 0) places.shift();
  return places;
}

export function serializeSymbolSequence(definition, sequence, params = {}) {
  if (!Array.isArray(sequence)) throw new TypeError('Symbol sequence must be an array');
  if (definition.opId === 'scoutStick') {
    if (!['classic', 'samurai'].includes(params.variant ?? 'classic')) throw new TypeError('Unknown stick-code variant');
    if (!['vh', 'hv'].includes(params.order ?? 'vh')) throw new TypeError('Unknown text stroke order');
  }
  const symbols = new Map(availableSymbols(definition, params, 'decode').map(symbol => [symbol.id, symbol]));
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
  if (definition.opId === 'babylonianNumerals') {
    const places = groupBabylonianPlaces(sequence, symbols);
    return places.map(p => p.syms.map(s => s.token).join('')).join(' ');
  }
  const isConcatenated = definition.opId === 'dancingMen' || definition.serializedRepresentation === 'concatenated-tokens';
  const tokens = [];
  for (const id of sequence) {
    if (id === '@space') {
      if (definition.opId === 'scoutStick') {
        tokens.push('/');
      } else if (definition.opId === 'dancingMen') {
        tokens.push(' ');
      } else if (definition.opId === 'wingdings' && params.mode === 'pua') {
        tokens.push('\uF020');
      } else if (definition.supportsSpace || definition.opId === 'astroSymbols') {
        const spTok = definition.spaceToken ?? ' ';
        // Avoid turning space-delimited join(' ') + ' ' token into triple spaces (astroSymbols).
        if (!isConcatenated && spTok.trim() === '') {
          continue;
        }
        tokens.push(spTok);
      } else {
        throw new TypeError('This legacy carrier has no word-space adapter');
      }
      continue;
    }
    const symbol = symbols.get(id);
    if (!symbol || symbol.disabled || typeof symbol.token !== 'string') throw new TypeError('Unsupported image symbol: ' + id);
    let token = symbol.token;
    if (definition.opId === 'scoutStick' && params.order === 'hv') token = [...token].reverse().join('');
    if (definition.opId === 'dancingMen' && symbol.flagged) token += ' ';
    tokens.push(token);
  }
  if (definition.opId === 'clockCipher') {
    const sep = params.sep != null ? String(params.sep) : ' ';
    return tokens.join(sep);
  }
  if (isConcatenated) {
    if (definition.opId === 'wingdings' && params.mode === 'pua') {
      return tokens.join('');
    }
    return tokens.join('').replace(/ +/g, ' ').trim();
  }
  return tokens.join(' ');
}

export function serializeEncodeSequence(definition, sequence, params = {}) {
  if (!Array.isArray(sequence)) throw new TypeError('Symbol sequence must be an array');
  if (!sequence.length) return '';
  const syms = availableSymbols(definition, params, 'encode');
  const symMap = new Map(syms.map(s => [s.id, s]));
  const opId = definition.opId;

  if (opId === 'egyptianNumerals') {
    let total = 0n;
    let count = 0;
    for (const id of sequence) {
      if (id === '@space') continue;
      const sym = symMap.get(id);
      if (!sym || sym.disabled) throw new TypeError('Unsupported image symbol: ' + id);
      total += BigInt(sym.letter);
      count++;
    }
    return count ? total.toString() : '';
  }

  if (opId === 'dcode-extras-2026-10/num-tally') {
    let total = 0n;
    let count = 0;
    for (const id of sequence) {
      if (id === '@space') continue;
      const sym = symMap.get(id);
      if (!sym || sym.disabled) throw new TypeError('Unsupported image symbol: ' + id);
      total += BigInt(parseInt(sym.letter, 10));
      count++;
    }
    return count ? total.toString() : '';
  }

  if (opId === 'dcode-extras-2026-10/num-cistercian') {
    const slots = { 1: 0, 10: 0, 100: 0, 1000: 0 };
    let count = 0;
    for (const id of sequence) {
      if (id === '@space') continue;
      const sym = symMap.get(id);
      if (!sym || sym.disabled) throw new TypeError('Unsupported image symbol: ' + id);
      const val = Number(sym.letter);
      if (val < 10) slots[1] = val;
      else if (val < 100) slots[10] = val;
      else if (val < 1000) slots[100] = val;
      else slots[1000] = val;
      count++;
    }
    if (!count) return '';
    return String(slots[1] + slots[10] + slots[100] + slots[1000]);
  }

  if (opId === 'mayaNumerals') {
    const digits = [];
    for (const id of sequence) {
      if (id === '@space') continue;
      const sym = symMap.get(id);
      if (!sym || sym.disabled) throw new TypeError('Unsupported image symbol: ' + id);
      digits.push(BigInt(sym.letter));
    }
    if (!digits.length) return '';
    while (digits.length > 1 && digits[0] === 0n) digits.shift();
    const lo = [...digits].reverse();
    let val = 0n;
    let weight = 1n;
    const longcount = params.mode === 'longcount';
    for (let i = 0; i < lo.length; i++) {
      if (i === 1) weight *= 20n;
      else if (i >= 2) weight *= (longcount && i === 2) ? 18n : 20n;
      const d = (longcount && i === 1 && lo[i] > 17n) ? 17n : lo[i];
      val += d * weight;
    }
    return val.toString();
  }

  if (opId === 'dcode-extras-2026-10/sym-kaktovik-uni' || opId === 'dcode-extras-2026-10/num-kaktovik') {
    let val = 0n;
    let count = 0;
    for (const id of sequence) {
      if (id === '@space') continue;
      const sym = symMap.get(id);
      if (!sym || sym.disabled) throw new TypeError('Unsupported image symbol: ' + id);
      val = val * 20n + BigInt(sym.letter);
      count++;
    }
    return count ? val.toString() : '';
  }

  if (opId === 'babylonianNumerals') {
    const places = groupBabylonianPlaces(sequence, symMap);
    if (!places.length) return '';
    let val = 0n;
    for (const p of places) val = val * 60n + BigInt(p.value);
    return val.toString();
  }

  if (opId === 'dcode-extras-2026-10/num-bibi') {
    let val = 0n;
    let count = 0;
    for (const id of sequence) {
      if (id === '@space') continue;
      const sym = symMap.get(id);
      if (!sym || sym.disabled) throw new TypeError('Unsupported image symbol: ' + id);
      val = val * 16n + BigInt(parseInt(sym.letter[0], 16));
      count++;
    }
    return count ? val.toString() : '';
  }

  if (SPACE_TOKEN_ENCODE_OPS.has(opId)) {
    const parts = [];
    for (const id of sequence) {
      if (id === '@space') continue;
      const sym = symMap.get(id);
      if (!sym || sym.disabled) throw new TypeError('Unsupported image symbol: ' + id);
      const unit = getEncodeUnit(definition, sym, params);
      if (unit) parts.push(unit);
    }
    return parts.join(' ');
  }

  if (opId === 'dancingMen') {
    const parts = [];
    for (const id of sequence) {
      if (id === '@space') { parts.push(' '); continue; }
      const sym = symMap.get(id);
      if (!sym || sym.disabled) throw new TypeError('Unsupported image symbol: ' + id);
      parts.push(sym.flagged ? sym.letter + ' ' : sym.letter);
    }
    return parts.join('').replace(/ +/g, ' ').trim();
  }

  const parts = [];
  for (const id of sequence) {
    if (id === '@space') { parts.push(' '); continue; }
    const sym = symMap.get(id);
    if (!sym || sym.disabled) throw new TypeError('Unsupported image symbol: ' + id);
    parts.push(getEncodeUnit(definition, sym, params));
  }
  return parts.join('');
}

function parseSevenSegRows(text, symbols) {
  const lines = String(text ?? '').replace(/\r/g, '').split('\n');
  while (lines.length > 3 && lines[lines.length - 1].trim() === '') lines.pop();
  while (lines.length > 3 && lines[0].trim() === '') lines.shift();
  if (lines.length !== 3) return null;
  const maxW = Math.max(...lines.map(l => l.replace(/\s+$/, '').length));
  if (maxW < 3 || (maxW + 1) % 4 !== 0) return null;
  const rows = lines.map(l => l.replace(/\s+$/, '').padEnd(maxW, ' '));
  const count = (maxW + 1) / 4;
  const seq = [];
  for (let i = 0; i < count; i++) {
    const col = [0, 1, 2].map(r => rows[r].slice(i * 4, i * 4 + 3));
    const hit = symbols.find(s => !s.disabled && Array.isArray(s.rows) && s.rows.every((row, r) => row === col[r]));
    if (!hit) return null;
    seq.push(hit);
  }
  return seq;
}

function parseBabylonianPlace(placeText, enabledSyms) {
  if (placeText === '0') {
    const zero = enabledSyms.find(s => s.token === '0');
    return zero ? { syms: [zero], unmatched: [] } : { syms: [], unmatched: ['0'] };
  }
  const byLen = [...enabledSyms]
    .filter(s => s.token && s.token !== '0')
    .sort((a, b) => b.token.length - a.token.length);
  const syms = [];
  const unmatched = [];
  let i = 0;
  while (i < placeText.length) {
    let hit = null;
    for (const s of byLen) {
      if (placeText.startsWith(s.token, i)) { hit = s; break; }
    }
    if (hit) {
      syms.push(hit);
      i += hit.token.length;
    } else {
      const cp = placeText.codePointAt(i);
      const ch = String.fromCodePoint(cp);
      // Wikipedia DISH U+12079 fallback to 1
      if (cp === 0x12079) {
        const one = enabledSyms.find(s => s.letter === '1');
        if (one) { syms.push(one); i += ch.length; continue; }
      }
      unmatched.push(ch);
      i += ch.length;
    }
  }
  return { syms, unmatched };
}

function integerToEncodeSequence(definition, numStr, enabledSyms, params) {
  const n = BigInt(numStr);
  const opId = definition.opId;
  const byLetter = new Map();
  for (const s of enabledSyms) if (!byLetter.has(s.letter)) byLetter.set(s.letter, s);

  if (opId === 'mayaNumerals') {
    if (n === 0n) return byLetter.has('0') ? [byLetter.get('0').id] : [];
    const digits = [];
    let rem = n;
    digits.push(Number(rem % 20n)); rem /= 20n;
    if (params.mode === 'longcount') {
      if (rem > 0n) { digits.push(Number(rem % 18n)); rem /= 18n; }
      while (rem > 0n) { digits.push(Number(rem % 20n)); rem /= 20n; }
    } else {
      while (rem > 0n) { digits.push(Number(rem % 20n)); rem /= 20n; }
    }
    return digits.reverse().map(d => byLetter.get(String(d))?.id).filter(Boolean);
  }

  if (opId === 'dcode-extras-2026-10/sym-kaktovik-uni' || opId === 'dcode-extras-2026-10/num-kaktovik') {
    if (n === 0n) return byLetter.has('0') ? [byLetter.get('0').id] : [];
    const digits = [];
    let rem = n;
    while (rem > 0n) { digits.unshift(Number(rem % 20n)); rem /= 20n; }
    return digits.map(d => byLetter.get(String(d))?.id).filter(Boolean);
  }

  if (opId === 'babylonianNumerals') {
    if (n === 0n) return byLetter.has('0') ? [byLetter.get('0').id] : [];
    const places = [];
    let rem = n;
    while (rem > 0n) { places.unshift(Number(rem % 60n)); rem /= 60n; }
    const seq = [];
    for (let idx = 0; idx < places.length; idx++) {
      if (idx > 0) seq.push('@space');
      const d = places[idx];
      if (d === 0) {
        if (byLetter.has('0')) seq.push(byLetter.get('0').id);
      } else {
        const tens = Math.floor(d / 10) * 10;
        const units = d % 10;
        if (tens && byLetter.has(String(tens))) seq.push(byLetter.get(String(tens)).id);
        if (units && byLetter.has(String(units))) seq.push(byLetter.get(String(units)).id);
      }
    }
    return seq;
  }

  if (opId === 'egyptianNumerals') {
    if (n <= 0n || n > 9999999n) return [];
    const seq = [];
    let rem = Number(n);
    for (const unit of [1000000, 100000, 10000, 1000, 100, 10, 1]) {
      const cnt = Math.floor(rem / unit);
      rem %= unit;
      const sym = byLetter.get(String(unit));
      if (sym) for (let k = 0; k < cnt; k++) seq.push(sym.id);
    }
    return seq;
  }

  if (opId === 'dcode-extras-2026-10/num-tally') {
    if (n <= 0n || n > 500n) return [];
    const seq = [];
    let rem = Number(n);
    const five = byLetter.get('5');
    while (rem >= 5 && five) { seq.push(five.id); rem -= 5; }
    if (rem > 0 && byLetter.has(String(rem))) seq.push(byLetter.get(String(rem)).id);
    return seq;
  }

  if (opId === 'dcode-extras-2026-10/num-cistercian') {
    if (n <= 0n || n > 9999n) return [];
    const v = Number(n);
    const seq = [];
    const parts = [Math.floor(v / 1000) * 1000, Math.floor((v % 1000) / 100) * 100, Math.floor((v % 100) / 10) * 10, v % 10];
    for (const p of parts) {
      if (p > 0 && byLetter.has(String(p))) seq.push(byLetter.get(String(p)).id);
    }
    return seq;
  }

  if (opId === 'dcode-extras-2026-10/num-bibi') {
    const hex = n.toString(16).toUpperCase();
    const seq = [];
    for (const h of hex) {
      const hit = enabledSyms.find(s => s.letter.startsWith(h + ' '));
      if (hit) seq.push(hit.id);
    }
    return seq;
  }

  return [];
}

export function parseTextToSymbolSequence(definition, text, params = {}, direction = 'decode') {
  const raw = String(text ?? '');
  if (!raw.trim()) return { sequence: [], matchedCount: 0, unmatched: [], exact: true };
  const allSyms = availableSymbols(definition, params, direction);
  const enabledSyms = allSyms.filter(s => !s.disabled);
  const opId = definition.opId;

  if (direction === 'encode') {
    if (NUMERIC_ENCODE_OPS.has(opId)) {
      const trimmed = raw.trim();
      if (/^\d+$/.test(trimmed)) {
        const seq = integerToEncodeSequence(definition, trimmed, enabledSyms, params);
        const count = seq.filter(x => x !== '@space').length;
        return { sequence: seq, matchedCount: count, unmatched: count ? [] : [trimmed], exact: count > 0 };
      }
      return { sequence: [], matchedCount: 0, unmatched: [trimmed], exact: false };
    }
    if (opId === 'dancingMen') {
      const words = raw.trim().toUpperCase().split(/\s+/).filter(Boolean);
      const seq = [];
      const unmatched = [];
      const useFlag = params.flags !== 'noflag';
      for (let wi = 0; wi < words.length; wi++) {
        const w = words[wi];
        const letters = [...w].filter(c => /^[A-Z]$/.test(c));
        for (const ch of w) if (!/^[A-Z]$/.test(ch)) unmatched.push(ch);
        for (let i = 0; i < letters.length; i++) {
          const isLast = i === letters.length - 1;
          const wantFlag = useFlag && isLast;
          const hit = enabledSyms.find(s => s.letter === letters[i] && !!s.flagged === wantFlag)
            || enabledSyms.find(s => s.letter === letters[i] && !s.flagged);
          if (hit) seq.push(hit.id);
          else unmatched.push(letters[i]);
        }
        if (!useFlag && wi < words.length - 1) seq.push('@space');
      }
      return { sequence: seq, matchedCount: seq.filter(x => x !== '@space').length, unmatched, exact: unmatched.length === 0 };
    }
    if (opId === 'astroSymbols') {
      const words = raw.trim().toUpperCase().split(/[^A-Z]+/).filter(Boolean);
      const seq = [];
      const unmatched = [];
      for (const w of words) {
        const hit = enabledSyms.find(s => getEncodeUnit(definition, s, params).toUpperCase() === w);
        if (hit) seq.push(hit.id);
        else unmatched.push(w);
      }
      return { sequence: seq, matchedCount: seq.length, unmatched, exact: unmatched.length === 0 };
    }
    if (opId === 'dcode-extras-2026-10/sym-hexagram') {
      const toks = raw.trim().split(/[\s,;，、]+/).filter(Boolean);
      const seq = [];
      const unmatched = [];
      for (const tok of toks) {
        const hit = enabledSyms.find(s => getEncodeUnit(definition, s, params) === tok);
        if (hit) seq.push(hit.id);
        else unmatched.push(tok);
      }
      return { sequence: seq, matchedCount: seq.length, unmatched, exact: unmatched.length === 0 };
    }
    if (opId === 'dcode-extras-2026-10/e3-staff') {
      const toks = raw.trim().split(/[\s,;|]+/).filter(Boolean);
      const seq = [];
      const unmatched = [];
      for (const tok of toks) {
        const hit = enabledSyms.find(s => s.token.toUpperCase() === tok.toUpperCase());
        if (hit) seq.push(hit.id);
        else unmatched.push(tok);
      }
      return { sequence: seq, matchedCount: seq.length, unmatched, exact: unmatched.length === 0 };
    }
    // Generic plaintext -> symbol matching (longest encodeUnit first)
    const caseSensitive = opId === 'wingdings'
      || opId === 'dcode-extras-2026-10/e1-webdings'
      || opId === 'dcode-extras-2026-10/d1-albhed'
      || opId === 'dcode-extras-2026-10/sym-klingon';
    const candidates = enabledSyms
      .map(s => ({ s, unit: getEncodeUnit(definition, s, params) }))
      .filter(x => x.unit.length > 0)
      .sort((a, b) => b.unit.length - a.unit.length);
    const allowSpace = supportsSpaceInput(definition, params, 'encode');
    const seq = [];
    const unmatched = [];
    let i = 0;
    while (i < raw.length) {
      if (raw[i] === ' ' && allowSpace) {
        seq.push('@space');
        i++;
        continue;
      }
      let hit = null;
      for (const c of candidates) {
        const slice = raw.slice(i, i + c.unit.length);
        if (caseSensitive ? slice === c.unit : slice.toUpperCase() === c.unit.toUpperCase()) {
          hit = c;
          break;
        }
      }
      if (hit) {
        seq.push(hit.s.id);
        i += hit.unit.length;
      } else {
        const cp = raw.codePointAt(i);
        const ch = String.fromCodePoint(cp);
        if (!/\s/.test(ch)) unmatched.push(ch);
        i += ch.length;
      }
    }
    return { sequence: seq, matchedCount: seq.filter(x => x !== '@space').length, unmatched, exact: unmatched.length === 0 };
  }

  // ===== DECODE DIRECTION (carrier text -> symbol sequence) =====
  if (definition.serializedRepresentation === 'seven-segment-3row') {
    const parsed = parseSevenSegRows(raw, enabledSyms);
    if (parsed) {
      return { sequence: parsed.map(s => s.id), matchedCount: parsed.length, unmatched: [], exact: true };
    }
    return { sequence: [], matchedCount: 0, unmatched: [raw.trim()], exact: false };
  }

  if (opId === 'scoutStick') {
    const toks = raw.trim().split(/\s+/).filter(Boolean);
    const byTok = new Map(enabledSyms.map(s => [s.token, s]));
    const seq = [];
    const unmatched = [];
    for (const tok of toks) {
      if (/^\/+$/.test(tok)) {
        for (let k = 0; k < tok.length; k++) seq.push('@space');
        continue;
      }
      const key = params.order === 'hv' && /^[|\-]+$/.test(tok) ? [...tok].reverse().join('') : tok;
      const hit = byTok.get(key);
      if (hit) seq.push(hit.id);
      else unmatched.push(tok);
    }
    return { sequence: seq, matchedCount: seq.filter(x => x !== '@space').length, unmatched, exact: unmatched.length === 0 };
  }

  if (opId === 'dancingMen') {
    const words = raw.trim().toUpperCase().split(/[\s,;]+/).filter(Boolean);
    const seq = [];
    const unmatched = [];
    for (let wi = 0; wi < words.length; wi++) {
      const m = /^([A-Z]+)(\*?)$/.exec(words[wi]);
      if (!m) { unmatched.push(words[wi]); continue; }
      const [, letters, star] = m;
      const hasFlag = star === '*';
      for (let i = 0; i < letters.length; i++) {
        const wantFlag = hasFlag && i === letters.length - 1;
        const hit = enabledSyms.find(s => s.letter === letters[i] && !!s.flagged === wantFlag)
          || (!wantFlag ? null : enabledSyms.find(s => s.letter === letters[i] && !s.flagged));
        if (hit) seq.push(hit.id);
        else unmatched.push(letters[i] + (wantFlag ? '*' : ''));
      }
      if (!hasFlag && wi < words.length - 1) seq.push('@space');
    }
    return { sequence: seq, matchedCount: seq.filter(x => x !== '@space').length, unmatched, exact: unmatched.length === 0 };
  }

  if (opId === 'clockCipher') {
    const sep = params.sep != null ? String(params.sep) : ' ';
    const toks = sep === ''
      ? (raw.match(/1[0-2]:\d{2}|[1-9]:\d{2}|[\s\S]/g) || [])
      : raw.split(sep).filter(Boolean);
    const byTok = new Map(enabledSyms.map(s => [s.token, s]));
    const seq = [];
    const unmatched = [];
    for (const tok of toks) {
      const hit = byTok.get(tok) || byTok.get(tok.trim());
      if (hit) seq.push(hit.id);
      else unmatched.push(tok);
    }
    return { sequence: seq, matchedCount: seq.length, unmatched, exact: unmatched.length === 0 };
  }

  if (opId === 'babylonianNumerals') {
    const places = raw.trim().split(/[\s,;]+/).filter(Boolean);
    const seq = [];
    const unmatched = [];
    for (let pi = 0; pi < places.length; pi++) {
      if (pi > 0) seq.push('@space');
      const res = parseBabylonianPlace(places[pi], enabledSyms);
      for (const s of res.syms) seq.push(s.id);
      unmatched.push(...res.unmatched);
    }
    return { sequence: seq, matchedCount: seq.filter(x => x !== '@space').length, unmatched, exact: unmatched.length === 0 };
  }

  if (opId === 'dcode-extras-2026-10/num-cistercian') {
    const re = /(千位|百位|十位|个位)[（(][^）)]*[）)]\s*=\s*(\d)/g;
    const seq = [];
    let m;
    while ((m = re.exec(raw)) !== null) {
      const [, place, digit] = m;
      const hit = enabledSyms.find(s => s.token.startsWith(place) && s.token.endsWith('=' + digit));
      if (hit) seq.push(hit.id);
    }
    return { sequence: seq, matchedCount: seq.length, unmatched: seq.length ? [] : [raw.trim()], exact: seq.length > 0 };
  }

  if (opId === 'dcode-extras-2026-10/num-kaktovik') {
    const body = raw.replace(/^\s*\d+\s*=\s*/, '').trim();
    const toks = body.split(/\s+/).filter(Boolean);
    const byTok = new Map(enabledSyms.map(s => [s.token, s]));
    const seq = [];
    const unmatched = [];
    for (const tok of toks) {
      const hit = byTok.get(tok) || (tok === 'X' ? byTok.get('[X]') : null);
      if (hit) seq.push(hit.id);
      else unmatched.push(tok);
    }
    return { sequence: seq, matchedCount: seq.length, unmatched, exact: unmatched.length === 0 };
  }

  if (opId === 'dcode-extras-2026-10/sym-hexagram') {
    const byTok = new Map(enabledSyms.map(s => [s.token, s]));
    const seq = [];
    const unmatched = [];
    for (const ch of raw) {
      const cp = ch.codePointAt(0);
      if (cp >= 0x4dc0 && cp <= 0x4dff) {
        const hit = byTok.get(ch);
        if (hit) seq.push(hit.id);
      } else if (!/\s/.test(ch)) {
        unmatched.push(ch);
      }
    }
    return { sequence: seq, matchedCount: seq.length, unmatched: seq.length ? [] : unmatched, exact: seq.length > 0 && unmatched.length === 0 };
  }

  if (opId === 'astroSymbols') {
    const byTok = new Map();
    for (const s of enabledSyms) if (s.token && !byTok.has(s.token)) byTok.set(s.token, s);
    const seq = [];
    const unmatched = [];
    for (const ch of raw) {
      if (/\s/.test(ch)) continue;
      const hit = byTok.get(ch);
      if (hit) seq.push(hit.id);
      else unmatched.push(ch);
    }
    return { sequence: seq, matchedCount: seq.length, unmatched, exact: unmatched.length === 0 };
  }

  if (definition.serializedRepresentation === 'space-delimited-legacy-tokens') {
    const toks = raw.trim().split(/[\s,;]+/).filter(Boolean);
    const byExact = new Map();
    const byUpper = new Map();
    for (const s of enabledSyms) {
      if (typeof s.token === 'string' && s.token) {
        if (!byExact.has(s.token)) byExact.set(s.token, s);
        const up = s.token.toUpperCase();
        if (!byUpper.has(up)) byUpper.set(up, s);
      }
    }
    const seq = [];
    const unmatched = [];
    for (const tok of toks) {
      const hit = byExact.get(tok) || byUpper.get(tok.toUpperCase());
      if (hit) seq.push(hit.id);
      else unmatched.push(tok);
    }
    return { sequence: seq, matchedCount: seq.length, unmatched, exact: unmatched.length === 0 };
  }

  // Concatenated-tokens (longest token first)
  const byLen = [...enabledSyms]
    .filter(s => typeof s.token === 'string' && s.token.length > 0)
    .sort((a, b) => b.token.length - a.token.length);
  const seq = [];
  const unmatched = [];
  const allowSpace = supportsSpaceInput(definition, params, 'decode');
  const isPuaWingdings = opId === 'wingdings' && params.mode === 'pua';
  let i = 0;
  while (i < raw.length) {
    if (isPuaWingdings && raw[i] === '\uF020') {
      seq.push('@space');
      i++;
      continue;
    }
    if (raw[i] === ' ' && allowSpace && !isPuaWingdings) {
      seq.push('@space');
      i++;
      continue;
    }
    let hit = null;
    for (const s of byLen) {
      if (raw.startsWith(s.token, i)) { hit = s; break; }
    }
    if (!hit && (opId === 'occult' || opId === 'alienAlphabet')) {
      const chUp = raw[i].toUpperCase();
      hit = byLen.find(s => s.token.length === 1 && s.token.toUpperCase() === chUp) || null;
    }
    if (hit) {
      seq.push(hit.id);
      i += hit.token.length;
    } else {
      const cp = raw.codePointAt(i);
      const ch = String.fromCodePoint(cp);
      if (!/\s/.test(ch)) unmatched.push(ch);
      i += ch.length;
    }
  }
  return { sequence: seq, matchedCount: seq.filter(x => x !== '@space').length, unmatched, exact: unmatched.length === 0 };
}

export function resolveOutputSymbols(definition, outputText, params = {}, plaintextInput = '') {
  const raw = String(outputText ?? '');
  if (!raw.trim()) return { items: [], symbolCount: 0, hasVisuals: false };
  const opId = definition.opId;
  const allSyms = availableSymbols(definition, params, 'decode');
  const enabledSyms = allSyms.filter(s => !s.disabled);
  const items = [];
  const pushSym = (symbol) => items.push({ kind: 'symbol', symbol });
  const pushSpace = () => items.push({ kind: 'space' });
  const pushNewline = () => items.push({ kind: 'newline' });
  const pushRaw = (text) => { if (text) items.push({ kind: 'raw', text }); };

  if (definition.serializedRepresentation === 'seven-segment-3row') {
    const parsed = parseSevenSegRows(raw, enabledSyms);
    if (parsed) {
      for (const s of parsed) pushSym(s);
    } else {
      pushRaw(raw);
    }
  } else if (opId === 'dcode-extras-2026-10/e3-staff') {
    const firstLine = raw.split(/\r?\n/)[0] || '';
    const notes = [...firstLine.matchAll(/([A-G][#b]?\d)\(\d+\)/g)].map(m => m[1]);
    const toks = notes.length ? notes : String(plaintextInput || '').trim().split(/[\s,;|]+/).filter(Boolean);
    for (const tok of toks) {
      const hit = enabledSyms.find(s => s.token.toUpperCase() === tok.toUpperCase());
      if (hit) pushSym(hit);
      else pushRaw(tok);
    }
  } else if (opId === 'dcode-extras-2026-10/num-cistercian') {
    const re = /(千位|百位|十位|个位)[（(][^）)]*[）)]\s*=\s*(\d)/g;
    let m;
    while ((m = re.exec(raw)) !== null) {
      const [, place, digit] = m;
      const hit = enabledSyms.find(s => s.token.startsWith(place) && s.token.endsWith('=' + digit));
      if (hit) pushSym(hit);
    }
  } else if (opId === 'dcode-extras-2026-10/num-kaktovik') {
    const body = raw.replace(/^\s*\d+\s*=\s*/, '').trim();
    const byTok = new Map(enabledSyms.map(s => [s.token, s]));
    for (const tok of body.split(/\s+/).filter(Boolean)) {
      const hit = byTok.get(tok) || (tok === 'X' ? byTok.get('[X]') : null);
      if (hit) pushSym(hit);
      else pushRaw(tok);
    }
  } else if (opId === 'dcode-extras-2026-10/sym-hexagram') {
    const byTok = new Map(enabledSyms.map(s => [s.token, s]));
    for (const ch of raw) {
      const cp = ch.codePointAt(0);
      if (cp >= 0x4dc0 && cp <= 0x4dff) {
        const hit = byTok.get(ch);
        if (hit) pushSym(hit);
      }
    }
  } else if (opId === 'scoutStick') {
    const byTok = new Map(enabledSyms.map(s => [s.token, s]));
    const lines = raw.replace(/\r/g, '').split('\n');
    lines.forEach((line, li) => {
      if (li > 0) pushNewline();
      for (const tok of line.trim().split(/\s+/).filter(Boolean)) {
        if (/^\/+$/.test(tok)) {
          for (let k = 0; k < tok.length; k++) pushSpace();
          continue;
        }
        if (tok.startsWith('\\')) { pushRaw(tok.slice(1)); continue; }
        const key = params.order === 'hv' && /^[|\-]+$/.test(tok) ? [...tok].reverse().join('') : tok;
        const hit = byTok.get(key);
        if (hit) pushSym(hit);
        else pushRaw(tok);
      }
    });
  } else if (opId === 'pigpen') {
    const byTok = new Map(enabledSyms.map(s => [s.token.toUpperCase(), s]));
    const lines = raw.replace(/\r/g, '').split('\n');
    lines.forEach((line, li) => {
      if (li > 0) pushNewline();
      const parts = line.match(/ {3,}|[^\s]+/g) || [];
      for (const tok of parts) {
        if (/^ {3,}$/.test(tok)) { pushSpace(); continue; }
        const hit = byTok.get(tok.toUpperCase());
        if (hit) pushSym(hit);
        else pushRaw(tok);
      }
    });
  } else if (opId === 'dancingMen') {
    const lines = raw.replace(/\r/g, '').split('\n');
    lines.forEach((line, li) => {
      if (li > 0) pushNewline();
      const words = line.trim().toUpperCase().split(/\s+/).filter(Boolean);
      words.forEach((word, wi) => {
        if (wi > 0) pushSpace();
        const m = /^([A-Z]+)(\*?)$/.exec(word);
        if (!m) { pushRaw(word); return; }
        const [, letters, star] = m;
        const hasFlag = star === '*';
        for (let i = 0; i < letters.length; i++) {
          const wantFlag = hasFlag && i === letters.length - 1;
          const hit = enabledSyms.find(s => s.letter === letters[i] && !!s.flagged === wantFlag)
            || enabledSyms.find(s => s.letter === letters[i] && !s.flagged);
          if (hit) pushSym(hit);
          else pushRaw(letters[i]);
        }
      });
    });
  } else if (opId === 'babylonianNumerals') {
    const places = raw.trim().split(/\s+/).filter(Boolean);
    places.forEach((place, pi) => {
      if (pi > 0) pushSpace();
      const res = parseBabylonianPlace(place, enabledSyms);
      for (const s of res.syms) pushSym(s);
      for (const u of res.unmatched) pushRaw(u);
    });
  } else if (opId === 'clockCipher') {
    const sep = params.sep != null ? String(params.sep) : ' ';
    const byTok = new Map(enabledSyms.map(s => [s.token, s]));
    const toks = sep === ''
      ? (raw.match(/1[0-2]:\d{2}|[1-9]:\d{2}|[\s\S]/g) || [])
      : raw.split(sep);
    for (const tok of toks) {
      if (!tok) continue;
      const hit = byTok.get(tok) || byTok.get(tok.trim());
      if (hit) pushSym(hit);
      else pushRaw(tok);
    }
  } else if (opId === 'astroSymbols') {
    const byTok = new Map();
    for (const s of enabledSyms) if (s.token && !byTok.has(s.token)) byTok.set(s.token, s);
    for (const ch of raw) {
      if (ch === '\n') { pushNewline(); continue; }
      if (ch === ' ') { pushSpace(); continue; }
      const hit = byTok.get(ch);
      if (hit) pushSym(hit);
      else pushRaw(ch);
    }
  } else if (definition.serializedRepresentation === 'space-delimited-legacy-tokens') {
    const byExact = new Map();
    const byUpper = new Map();
    for (const s of enabledSyms) {
      if (typeof s.token === 'string' && s.token) {
        if (!byExact.has(s.token)) byExact.set(s.token, s);
        const up = s.token.toUpperCase();
        if (!byUpper.has(up)) byUpper.set(up, s);
      }
    }
    const lines = raw.replace(/\r/g, '').split('\n');
    lines.forEach((line, li) => {
      if (li > 0) pushNewline();
      for (const tok of line.trim().split(/\s+/).filter(Boolean)) {
        const hit = byExact.get(tok) || byUpper.get(tok.toUpperCase());
        if (hit) pushSym(hit);
        else pushRaw(tok);
      }
    });
  } else {
    // Concatenated tokens (marineFlags, occult, alienAlphabet, wingdings, braille, sga, futhark, hieroglyphs, etc.)
    const byLen = [...enabledSyms]
      .filter(s => typeof s.token === 'string' && s.token.length > 0)
      .sort((a, b) => b.token.length - a.token.length);
    const isPuaWingdings = opId === 'wingdings' && params.mode === 'pua';
    let i = 0;
    while (i < raw.length) {
      const ch0 = raw[i];
      if (ch0 === '\r') { i++; continue; }
      if (ch0 === '\n') { pushNewline(); i++; continue; }
      if (isPuaWingdings && ch0 === '\uF020') { pushSpace(); i++; continue; }
      if (ch0 === ' ' && !isPuaWingdings) { pushSpace(); i++; continue; }
      let hit = null;
      for (const s of byLen) {
        if (raw.startsWith(s.token, i)) { hit = s; break; }
      }
      if (!hit && (opId === 'occult' || opId === 'alienAlphabet')) {
        const up = ch0.toUpperCase();
        hit = byLen.find(s => s.token.length === 1 && s.token.toUpperCase() === up) || null;
      }
      if (hit) {
        pushSym(hit);
        i += hit.token.length;
      } else {
        const cp = raw.codePointAt(i);
        const ch = String.fromCodePoint(cp);
        pushRaw(ch);
        i += ch.length;
      }
    }
  }

  const symbolCount = items.reduce((acc, it) => acc + (it.kind === 'symbol' ? 1 : 0), 0);
  return { items, symbolCount, hasVisuals: symbolCount > 0 };
}
