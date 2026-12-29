// Explicit data adapters. No encoding is inferred from the content.
export const HELPER_OPS = ['@codec', '@file', '@join', '@select'];
export function helperPorts(opId, params = {}) {
  const input = (name, accepts, required = true) => ({ name, accepts, required, kind: 'data' });
  const output = type => ({ name: 'out', accepts: [type], required: false, output: true, kind: 'data' });
  let inputs, outputs;
  if (opId === '@codec') {
    const mode = params.mode || 'utf8-to-bytes';
    inputs = [input('in', [mode.startsWith('bytes-') ? 'bytes' : 'text'])];
    outputs = [output(mode.startsWith('bytes-') ? 'text' : 'bytes')];
  } else if (opId === '@file') {
    inputs = [input('in', ['text', 'bytes'])]; outputs = [output('bytes')];
  } else if (opId === '@join') {
    const count = Number(params.count ?? 2);
    if (!Number.isInteger(count) || count < 2 || count > 32) throw new Error('Join requires 2 to 32 input ports');
    const type = params.kind === 'bytes' ? 'bytes' : 'text';
    inputs = Array.from({ length: count }, (_, i) => input('part:' + i, [type])); outputs = [output(type)];
  } else if (opId === '@select') {
    inputs = [input('in', ['text'])]; outputs = [output('text')];
  } else return null;
  return { opId, special: true, name: opId, directions: [], params: [], inputs, outputs };
}
const text = (value, extra = {}) => ({ type: 'text', text: String(value), ...extra });
const bytes = (value, extra = {}) => ({ type: 'bytes', bytes: value, ...extra });
export function runHelper(node, inputs) {
  const params = node.params || {}, value = inputs.in;
  if (node.opId === '@codec') {
    switch (params.mode || 'utf8-to-bytes') {
      case 'utf8-to-bytes': return bytes(new TextEncoder().encode(value.text));
      case 'bytes-to-utf8': return text(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(value.bytes));
      case 'bytes-to-hex': return text(Array.from(value.bytes, b => b.toString(16).padStart(2, '0')).join(''));
      case 'hex-to-bytes': {
        const raw = value.text.replace(/\s/g, '');
        if (!/^(?:[\da-f]{2})*$/i.test(raw)) throw new Error('Expected complete hexadecimal byte pairs');
        return bytes(Uint8Array.from(raw.match(/../g) || [], s => parseInt(s, 16)));
      }
      case 'bytes-to-base64': {
        let raw = ''; for (const b of value.bytes) raw += String.fromCharCode(b);
        return text(btoa(raw));
      }
      case 'base64-to-bytes': {
        const raw = value.text.replace(/\s/g, '');
        if (!/^[A-Za-z0-9+/]*={0,2}$/.test(raw) || raw.length % 4 === 1) throw new Error('Invalid Base64');
        return bytes(Uint8Array.from(atob(raw), c => c.charCodeAt(0)));
      }
      default: throw new Error('Unknown explicit encoding conversion');
    }
  }
  if (node.opId === '@file') {
    const files = value.files || [];
    const selected = params.name ? files.find(f => f.name === params.name) : files[Number(params.index ?? 0)];
    if (!selected) throw new Error('The selected output file does not exist');
    return bytes(selected.bytes, { files: [selected] });
  }
  if (node.opId === '@join') {
    const values = Array.from({ length: Number(params.count ?? 2) }, (_, i) => inputs['part:' + i]);
    if (params.kind !== 'bytes') return text(values.map(v => v.text).join(params.separator ?? ''));
    const result = new Uint8Array(values.reduce((n, v) => n + v.bytes.length, 0));
    let at = 0; for (const v of values) { result.set(v.bytes, at); at += v.bytes.length; }
    return bytes(result);
  }
  if (node.opId === '@select') {
    let result = JSON.parse(value.text);
    const path = String(params.path ?? '');
    if (path && !path.startsWith('/')) throw new Error('Use a JSON Pointer starting with /');
    for (const token of path ? path.slice(1).split('/') : []) {
      if (/~(?:[^01]|$)/.test(token)) throw new Error('Invalid JSON Pointer escape');
      const key = token.replace(/~1/g, '/').replace(/~0/g, '~');
      if (result == null || !Object.prototype.hasOwnProperty.call(result, key)) throw new Error('JSON Pointer did not match a value');
      result = result[key];
    }
    return text(typeof result === 'string' ? result : JSON.stringify(result));
  }
  throw new Error('Unknown data adapter');
}
