import { register } from './registry.js';
import { runLocalTokenizer } from './localTokenizerClient.js';

export const encodeModelTokens = (text, params = {}) => runLocalTokenizer(text, params, 'encode');
export const decodeModelTokens = (ids, params = {}) => runLocalTokenizer(ids, params, 'decode');

register({
  id: 'modelTokenizer', cat: 'text', name: '模型分词器',
  desc: '通过本机Python库转换文本与token ID；需本地桥和已有词表，不附带分词引擎或词表。',
  metadataVersion: 1, actionKind: 'codec', actionVerbs: { encode: 'encode', decode: 'decode' },
  tags: ['domain:encoding', 'data:text', 'scope:local-python'],
  requiresBridge: true,
  noAuto: true, autoRun: false, requiresWorker: true, timeoutMs: 65000,
  params: [
    { key: 'pythonId', type: 'select', label: 'Python解释器', labelKey: 'op.modelTokenizer.param.python', default: '', options: [{ value: '', label: '自动选择已安装依赖的环境', labelKey: 'op.modelTokenizer.python.auto' }] },
    { key: 'source', type: 'select', label: 'Python后端', labelKey: 'op.modelTokenizer.param.source', default: 'huggingface', options: [
      { value: 'huggingface', label: 'Transformers · 本地模型 / 缓存', labelKey: 'op.modelTokenizer.source.huggingface' },
      { value: 'tokenizer-json', label: 'tokenizers · tokenizer.json', labelKey: 'op.modelTokenizer.source.json' },
      { value: 'tiktoken', label: 'tiktoken · 本地编码缓存', labelKey: 'op.modelTokenizer.source.tiktoken' },
      { value: 'sentencepiece', label: 'SentencePiece · 原始 .model', labelKey: 'op.modelTokenizer.source.sentencepiece' },
      { value: 'byt5', label: 'Transformers · ByT5', labelKey: 'op.modelTokenizer.source.byt5' },
    ] },
    { key: 'model', type: 'text', label: '模型缓存名、编码名或本地路径', labelKey: 'op.modelTokenizer.param.model', default: '', fileImport: false },
    { key: 'revision', type: 'text', label: '本地缓存版本（可选）', labelKey: 'op.modelTokenizer.param.revision', default: '', fileImport: false },
    { key: 'special', type: 'select', label: '输入中的特殊token', labelKey: 'op.modelTokenizer.param.special', default: 'reject', options: [
      { value: 'reject', label: '拒绝特殊token', labelKey: 'op.modelTokenizer.special.reject' },
      { value: 'literal', label: '作为普通文本', labelKey: 'op.modelTokenizer.special.literal' },
      { value: 'recognize', label: '识别特殊token', labelKey: 'op.modelTokenizer.special.recognize' },
    ] },
    { key: 'skipSpecial', type: 'bool', label: '解码时跳过特殊token', labelKey: 'op.modelTokenizer.param.skipSpecial', default: false },
    { key: 'errors', type: 'select', label: '解码规则', labelKey: 'op.modelTokenizer.param.errors', default: 'replace', options: [
      { value: 'replace', label: '使用Python库原生解码', labelKey: 'op.modelTokenizer.errors.replace' },
      { value: 'strict', label: '严格UTF-8（仅支持的后端）', labelKey: 'op.modelTokenizer.errors.strict' },
    ] },
    { key: 'output', type: 'select', label: '编码输出', labelKey: 'op.modelTokenizer.param.output', default: 'ids', options: [
      { value: 'ids', label: 'JSON ID数组', labelKey: 'op.modelTokenizer.output.ids' },
      { value: 'details', label: '数量与逐token明细', labelKey: 'op.modelTokenizer.output.details' },
    ] },
  ],
  encode: encodeModelTokens, decode: decodeModelTokens,
});
