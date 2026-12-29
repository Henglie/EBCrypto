// Pure headless state machine for symbol-keyboard input & pictorial output.
// Shared across Normal UI and Minimal UI. Zero DOM or UI dependencies.
import catalog from "./symbolInputCatalog.js";
import {
  availableSymbols,
  supportsSpaceInput,
  spaceButtonLabel,
  serializeSymbolSequence,
  serializeEncodeSequence,
  parseTextToSymbolSequence,
  resolveOutputSymbols,
} from "./symbolInputAdapter.js";

const CATALOG_MAP = new Map(catalog.map(entry => [entry.opId, entry]));

export function findSymbolDefinition(opId) {
  return CATALOG_MAP.get(opId) || null;
}

export function getSymbolCatalog() {
  return catalog;
}

export function paramsSignature(params) {
  if (!params || typeof params !== 'object') return '{}';
  const keys = Object.keys(params).sort();
  const ordered = {};
  for (const k of keys) {
    const v = params[k];
    if (k === 'rawBytes' || typeof v === 'function') continue;
    ordered[k] = v;
  }
  return JSON.stringify(ordered);
}

function normalizeDirection(dir) {
  return dir === 'encode' ? 'encode' : 'decode';
}

function serializeForDirection(definition, direction, sequence, params) {
  if (!sequence.length) return '';
  return direction === 'encode'
    ? serializeEncodeSequence(definition, sequence, params)
    : serializeSymbolSequence(definition, sequence, params);
}

function remapSequence(definition, direction, sequence, oldParams, nextParams) {
  if (!sequence.length) return { ok: true, sequence: [] };
  const oldSyms = availableSymbols(definition, oldParams, direction);
  const nextSyms = availableSymbols(definition, nextParams, direction);
  const oldById = new Map(oldSyms.map(s => [s.id, s]));
  const hasVariantPalettes = Boolean(definition.alphabets || (definition.variantParam && definition.variants));
  const allowSpace = supportsSpaceInput(definition, nextParams, direction);
  const remapped = [];

  for (let idx = 0; idx < sequence.length; idx++) {
    const id = sequence[idx];
    if (id === '@space') {
      if (!allowSpace) return { ok: false, sequence: [] };
      remapped.push('@space');
      continue;
    }
    const old = oldById.get(id);
    if (!old) return { ok: false, sequence: [] };

    // Graceful downgrade for dancingMen when disabling word-end flags: A* -> A + space.
    if (definition.opId === 'dancingMen' && nextParams.flags === 'noflag' && old.flagged) {
      const plain = nextSyms.find(s => s.letter === old.letter && !s.flagged && !s.disabled);
      if (!plain) return { ok: false, sequence: [] };
      remapped.push(plain.id);
      if (idx < sequence.length - 1 && sequence[idx + 1] !== '@space') {
        remapped.push('@space');
      }
      continue;
    }

    const next = definition.variantIdentity === 'glyph' && !hasVariantPalettes
      ? nextSyms.find(s => s.id === id && !s.disabled)
      : nextSyms.find(s => s.letter === old.letter && !!s.flagged === !!old.flagged && !s.disabled);
    if (!next) return { ok: false, sequence: [] };
    remapped.push(next.id);
  }
  return { ok: true, sequence: remapped };
}

export function createSymbolInputController({
  definition: providedDef = null,
  opId = null,
  initialDirection = 'decode',
  initialParams = {},
  initialText = '',
  initialMode = null,
} = {}) {
  const definition = providedDef || (opId ? findSymbolDefinition(opId) : null);
  if (!definition) throw new TypeError('Unknown symbol input operation: ' + opId);

  let direction = normalizeDirection(initialDirection);
  let params = { ...(initialParams || {}) };
  let paramSig = paramsSignature(params);

  const buffers = {
    decode: { mode: 'visual', sequence: [], text: '' },
    encode: { mode: 'text', sequence: [], text: '' },
  };

  if (initialMode === 'visual' || initialMode === 'text') {
    buffers[direction].mode = initialMode;
  }

  const initStr = String(initialText ?? '');
  if (initStr !== '') {
    buffers[direction].text = initStr;
    const parsed = parseTextToSymbolSequence(definition, initStr, params, direction);
    if (parsed.exact && parsed.sequence.length > 0) {
      buffers[direction].sequence = parsed.sequence;
    } else if (!initialMode) {
      buffers[direction].mode = 'text';
    }
  }

  function activeBuffer() {
    return buffers[direction];
  }

  function snapshot(extra = {}) {
    const buf = activeBuffer();
    return {
      opId: definition.opId,
      direction,
      mode: buf.mode,
      text: buf.text,
      sequence: buf.sequence.slice(),
      symbols: availableSymbols(definition, params, direction),
      supportsSpace: supportsSpaceInput(definition, params, direction),
      params: { ...params },
      ...extra,
    };
  }

  function applyParams(nextParams) {
    if (!nextParams || typeof nextParams !== 'object') return false;
    const nextSig = paramsSignature(nextParams);
    if (nextSig === paramSig) return false;
    const oldParams = params;
    params = { ...nextParams };
    paramSig = nextSig;

    for (const dir of ['decode', 'encode']) {
      const buf = buffers[dir];
      if (!buf.sequence.length) continue;
      const res = remapSequence(definition, dir, buf.sequence, oldParams, params);
      if (res.ok) {
        buf.sequence = res.sequence;
        buf.text = serializeForDirection(definition, dir, buf.sequence, params);
      } else {
        // Keep existing text intact; clear incompatible visual sequence.
        buf.sequence = [];
      }
    }
    return true;
  }

  return {
    definition,

    getState() {
      return snapshot();
    },

    getBuffer(dir) {
      const d = normalizeDirection(dir);
      const buf = buffers[d];
      return { mode: buf.mode, text: buf.text, sequence: buf.sequence.slice() };
    },

    getInputValue() {
      return activeBuffer().text;
    },

    spaceLabel(locale = 'zh') {
      return spaceButtonLabel(definition, locale);
    },

    setDirection(nextDir, nextParams) {
      const paramsChanged = applyParams(nextParams);
      const norm = normalizeDirection(nextDir);
      const changed = norm !== direction;
      direction = norm;
      return snapshot({ changed, paramsChanged });
    },

    setMode(nextMode, nextParams, { sync = true } = {}) {
      if (nextMode !== 'visual' && nextMode !== 'text') {
        throw new TypeError('Input mode must be "visual" or "text"');
      }
      const paramsChanged = applyParams(nextParams);
      const buf = activeBuffer();
      const changed = buf.mode !== nextMode;
      buf.mode = nextMode;
      let parseResult = null;
      if (nextMode === 'visual' && sync) {
        if (!buf.text.trim()) {
          buf.sequence = [];
          parseResult = { sequence: [], matchedCount: 0, unmatched: [], exact: true };
        } else {
          parseResult = parseTextToSymbolSequence(definition, buf.text, params, direction);
          if (parseResult.sequence.length > 0) {
            buf.sequence = parseResult.sequence;
            if (parseResult.exact) {
              buf.text = serializeForDirection(definition, direction, buf.sequence, params);
            }
          } else {
            buf.sequence = [];
          }
        }
      }
      return snapshot({ changed, paramsChanged, parseResult });
    },

    appendSymbol(symbolId, nextParams) {
      applyParams(nextParams);
      const buf = activeBuffer();
      const nextSeq = [...buf.sequence, symbolId];
      const nextText = serializeForDirection(definition, direction, nextSeq, params);
      buf.sequence = nextSeq;
      buf.text = nextText;
      return snapshot({ action: 'append' });
    },

    appendSpace(nextParams) {
      applyParams(nextParams);
      if (!supportsSpaceInput(definition, params, direction)) {
        return snapshot({ action: 'noop' });
      }
      const buf = activeBuffer();
      const nextSeq = [...buf.sequence, '@space'];
      const nextText = serializeForDirection(definition, direction, nextSeq, params);
      buf.sequence = nextSeq;
      buf.text = nextText;
      return snapshot({ action: 'append' });
    },

    removeAt(index, nextParams) {
      applyParams(nextParams);
      const buf = activeBuffer();
      if (index < 0 || index >= buf.sequence.length) return snapshot({ action: 'noop' });
      const nextSeq = buf.sequence.slice(0, index).concat(buf.sequence.slice(index + 1));
      buf.sequence = nextSeq;
      buf.text = serializeForDirection(definition, direction, nextSeq, params);
      return snapshot({ action: 'remove' });
    },

    undo(nextParams) {
      applyParams(nextParams);
      const buf = activeBuffer();
      if (!buf.sequence.length) return snapshot({ action: 'noop' });
      const nextSeq = buf.sequence.slice(0, -1);
      buf.sequence = nextSeq;
      buf.text = serializeForDirection(definition, direction, nextSeq, params);
      return snapshot({ action: 'undo' });
    },

    clear(nextParams) {
      applyParams(nextParams);
      const buf = activeBuffer();
      buf.sequence = [];
      buf.text = '';
      return snapshot({ action: 'clear' });
    },

    setSequence(nextSeq, nextParams) {
      applyParams(nextParams);
      const buf = activeBuffer();
      const arr = Array.isArray(nextSeq) ? nextSeq.slice() : [];
      buf.sequence = arr;
      buf.text = serializeForDirection(definition, direction, arr, params);
      return snapshot({ action: 'replace' });
    },

    setText(text, nextParams, { syncSequence = false } = {}) {
      applyParams(nextParams);
      const buf = activeBuffer();
      const value = String(text ?? '');
      buf.text = value;
      if (syncSequence) {
        const parsed = parseTextToSymbolSequence(definition, value, params, direction);
        buf.sequence = parsed.sequence;
        return snapshot({ action: 'text', parseResult: parsed });
      }
      if (!value) {
        buf.sequence = [];
      } else if (buf.sequence.length) {
        try {
          const currentSerialized = serializeForDirection(definition, direction, buf.sequence, params);
          if (currentSerialized !== value) buf.sequence = [];
        } catch {
          buf.sequence = [];
        }
      }
      return snapshot({ action: 'text' });
    },

    syncTextToVisual(nextParams) {
      applyParams(nextParams);
      const buf = activeBuffer();
      const parsed = parseTextToSymbolSequence(definition, buf.text, params, direction);
      buf.mode = 'visual';
      if (parsed.sequence.length > 0) {
        buf.sequence = parsed.sequence;
        buf.text = serializeForDirection(definition, direction, buf.sequence, params);
      } else {
        buf.sequence = [];
      }
      return snapshot({ action: 'sync', parseResult: parsed });
    },

    transferFromOutput(targetDir, outputText, nextParams) {
      applyParams(nextParams);
      const nextDir = normalizeDirection(targetDir);
      direction = nextDir;
      const buf = buffers[nextDir];
      const value = String(outputText ?? '');
      buf.text = value;
      if (!value.trim()) {
        buf.sequence = [];
        return snapshot({ action: 'transfer', parseResult: { sequence: [], matchedCount: 0, unmatched: [], exact: true } });
      }
      const parsed = parseTextToSymbolSequence(definition, value, params, nextDir);
      if (parsed.exact && parsed.sequence.length > 0) {
        buf.sequence = parsed.sequence;
        if (nextDir === 'decode') buf.mode = 'visual';
      } else {
        buf.sequence = [];
        buf.mode = 'text';
      }
      return snapshot({ action: 'transfer', parseResult: parsed });
    },

    updateParams(nextParams) {
      const changed = applyParams(nextParams);
      return snapshot({ changed });
    },

    resolveOutput(outputText, nextParams, plaintextInput = '') {
      const activeParams = nextParams && typeof nextParams === 'object' ? nextParams : params;
      return resolveOutputSymbols(definition, outputText, activeParams, plaintextInput);
    },
  };
}

export {
  availableSymbols,
  supportsSpaceInput,
  spaceButtonLabel,
  serializeSymbolSequence,
  serializeEncodeSequence,
  parseTextToSymbolSequence,
  resolveOutputSymbols,
};
