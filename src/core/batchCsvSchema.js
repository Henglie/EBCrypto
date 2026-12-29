import { isSensitiveParamKey } from './secretPolicy.js';
const optionValue = (o) => (typeof o === 'string' ? o : (o && typeof o === 'object' && typeof o.value === 'string' ? o.value : null));
const FILE_BINARY_CATS = new Set(['forensic', 'archive', 'filefmt', 'image', 'audio', 'stegoFile']);

/** 参数定义 → CSV 列定义：只映射冻结类型，不做猜测。样例行必须能原样通过预检。 */
export function schemaForOp(op) {
  const directions = ['run', 'encode', 'decode'].filter((d) => typeof op[d] === 'function');
  // 没有字节适配器的 op 在预检阶段就拒绝 bytes/file，而不是等到执行才逐行失败。
  const acceptsBytes = op.acceptsBytes === true;
  const kinds = acceptsBytes ? ['text', 'bytes', 'file', 'none'] : ['text', 'none'];
  const defaultInputKind = op.io === 'none'
    ? 'none'
    : (acceptsBytes && op.fieldsMode !== 'slots' && FILE_BINARY_CATS.has(op.cat) ? 'bytes' : 'text');
  const columns = [
    { key: 'taskId', type: 'text', required: true, sample: 'row-1', note: '每行唯一标识' },
    { key: 'opId', type: 'enum', options: [op.id], required: true, default: op.id, sample: op.id },
    { key: 'direction', type: 'enum', options: directions, sample: directions[0] },
    {
      key: 'inputKind',
      type: 'enum',
      options: kinds,
      default: 'text',
      sample: defaultInputKind,
      note: acceptsBytes
        ? 'text=字面UTF-8文本；bytes=按encoding解码hex/base64/utf8；file=已选文件/目录相对路径（encoding留空）；none=无主输入'
        : 'text=字面UTF-8文本；none=无主输入',
    },
    {
      key: 'input',
      type: 'text',
      sample: '',
      note: acceptsBytes
        ? '主输入；inputKind=file 时填已选文件的相对路径（如 sample.bin 或 dir/a.png）且 encoding 留空；inputKind=bytes 时按 encoding 解成字节'
        : '主输入；inputKind=none 时留空',
    },
    {
      key: 'encoding',
      type: 'text',
      sample: defaultInputKind === 'bytes' ? 'hex' : '',
      note: acceptsBytes
        ? '仅 inputKind=bytes 时必填：hex / base64 / utf8；inputKind=file/text/none 时留空'
        : '仅 bytes 通道使用，当前算法保持留空',
    },
  ];
  const params = Array.isArray(op.params) ? op.params : [];
  for (const p of params) {
    if (!p || typeof p.key !== 'string') continue;
    const col = { key: 'param.' + p.key, type: 'text', note: p.label || '' };
    if (p.uiHidden && op.fieldsMode === 'slots' && op.fields?.some(field => field.mirrorParam === p.key)) col.template = false;
    if (p.default !== undefined) { col.default = p.default; col.sample = p.default; }
    if (p.type === 'number' || p.type === 'int' || p.type === 'float') col.type = 'number';
    else if (p.type === 'bool' || p.type === 'boolean') col.type = 'bool';
    else if (Array.isArray(p.options) && p.options.length) {
      const values = p.options.map(optionValue);
      if (values.every((v) => v !== null)) { col.type = 'enum'; col.options = values; }
    }
    // 数字/布尔/枚举列的空单元格会被预检拒绝，样例必须给出合法值；无默认值时取首个可用值。
    if (col.sample === undefined || col.sample === '') {
      if (col.type === 'number') col.sample = 0;
      else if (col.type === 'bool') col.sample = false;
      else if (col.type === 'enum') col.sample = col.options[0];
    }
    columns.push(col);
  }
  const fields = Array.isArray(op.fields) ? op.fields : [];
  for (const f of fields) {
    if (!f || typeof f.key !== 'string') continue;
    columns.push({ key: 'field.' + f.key, type: 'text', note: f.label || '结构化输入' });
    if (op.fieldsMode === 'slots' && f.accepts?.includes('bytes')) {
      const slotKinds = [...(f.accepts.includes('text') ? ['text'] : []), 'bytes', 'file'];
      const slotDefaultKind = slotKinds[0];
      columns.push({ key: 'fieldKind.' + f.key, type: 'enum', options: slotKinds, sample: slotDefaultKind,
        note: 'text: literal text; bytes: encoded value; file: selected relative path' });
      columns.push({ key: 'fieldEncoding.' + f.key, type: 'text', sample: slotDefaultKind === 'bytes' ? 'hex' : '',
        note: 'For bytes: hex / base64 / utf8. For file: leave empty.' });
    }
  }
  // Examples belong to the operation; no per-ID sample table lives in the UI.
  if (op.batchExample && typeof op.batchExample === 'object') {
    const example = op.batchExample;
    for (const col of columns) {
      let source = example;
      let key = col.key;
      if (col.key.startsWith('param.')) { source = example.params; key = col.key.slice(6); }
      else if (col.key.startsWith('field.')) { source = example.fields; key = col.key.slice(6); }
      else if (col.key.startsWith('fieldKind.')) { source = example.fieldKinds; key = col.key.slice(10); }
      else if (col.key.startsWith('fieldEncoding.')) { source = example.fieldEncodings; key = col.key.slice(14); }
      if (source && Object.prototype.hasOwnProperty.call(source, key)) col.sample = source[key];
    }
    if (!Object.prototype.hasOwnProperty.call(example, 'encoding')) {
      const kindCol = columns.find(c => c.key === 'inputKind');
      const encCol = columns.find(c => c.key === 'encoding');
      if (kindCol && encCol) encCol.sample = kindCol.sample === 'bytes' ? 'hex' : '';
    }
  }
  // Explicit CSV input may provide secrets; templates never carry their values.
  const sensitiveKeys = params.filter(p => p && p.sensitive === true).map(p => p.key);
  for (const col of columns) {
    if (col.key.startsWith('param.') && isSensitiveParamKey(op.id, col.key.slice(6), sensitiveKeys)) {
      delete col.default;
      col.sample = '';
    }
  }
  return { columns };
}
