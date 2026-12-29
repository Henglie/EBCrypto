import { normalizeTaskResult } from './batchTaskContract.js';
import { productExecutionStatus, productWarnings } from './productStatus.js';

const encoder = new TextEncoder();
export function normalizeFileBatchProduct(task, value, options) {
  return normalizeTaskResult({ taskId: task.taskId || task.id, opId: task.opId || '', attempt: task.attempt || 1 }, value, options);
}

function safeName(value, fallback, maxBytes = 110) {
  let name = String(value || fallback).replace(/\\/g, '/').split('/').pop()
    .replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/g, '_').replace(/[. ]+$/g, '');
  if (!name || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)) name = '_' + (name || fallback);
  let short = '';
  for (const char of name) {
    if (encoder.encode(short + char).length > maxBytes) break;
    short += char;
  }
  return short || fallback;
}

/** Every retained product is exported once, including partial-failure artifacts.
 * No parameters are exported. Per-input directories and case-insensitive suffixes
 * avoid collisions and path traversal in ZIP extractors on all target platforms. */
export function fileBatchArtifacts(results) {
  const output = [], used = new Set();
  const add = (path, bytes, mime, taskId, kind) => {
    const slash = path.lastIndexOf('/'), dir = path.slice(0, slash + 1), base = path.slice(slash + 1);
    let candidate = path, index = 2;
    while (used.has(candidate.toLowerCase())) {
      const dot = base.lastIndexOf('.');
      candidate = dir + (dot > 0 ? base.slice(0, dot) + '-' + index + base.slice(dot) : base + '-' + index);
      index++;
    }
    used.add(candidate.toLowerCase());
    output.push({ name: candidate, bytes, mime, taskId, kind });
    return candidate;
  };
  for (let i = 0; i < results.length; i++) {
    const row = results[i], product = row.out || row.product || (row.ok === false && !row.files
      ? { status: row.status || 'error', text: '', files: [], error: { code: row.errorCode || 'BATCH_ERROR', message: row.error || '' } } : row);
    if (!product || typeof product !== 'object') continue;
    const taskId = row.id || product.taskId || 'task-' + (i + 1);
    const stem = String(i + 1).padStart(3, '0') + '-' + safeName(row.name || taskId, 'input') + '/';
    const files = Array.isArray(product.files) ? product.files : [];
    const paths = [];
    for (let j = 0; j < files.length; j++) {
      const file = files[j];
      if (!(file.bytes instanceof Uint8Array)) throw new TypeError('Unnormalized file batch artifact');
      paths.push(add(stem + 'files/' + safeName(file.name, 'file-' + (j + 1) + '.bin'), file.bytes, file.mime || 'application/octet-stream', taskId, 'file'));
    }
    if (typeof product.text === 'string') add(stem + 'result.txt', encoder.encode(product.text), 'text/plain;charset=utf-8', taskId, 'text');
    if (product.bytes instanceof Uint8Array) add(stem + 'result.bin', product.bytes, 'application/octet-stream', taskId, 'bytes');
    if (Object.prototype.hasOwnProperty.call(product, 'json')) add(stem + 'result.json', encoder.encode(JSON.stringify(product.json, null, 2) + '\n'), 'application/json', taskId, 'json');
    const state = productExecutionStatus(product);
    add(stem + 'status.json', encoder.encode(JSON.stringify({ taskId, sourceName: row.name || '', status: state.status,
      error: state.error, files: paths, omitted: product.omitted || [], warnings: productWarnings(product) }, null, 2) + '\n'), 'application/json', taskId, 'status');
  }
  return output;
}
