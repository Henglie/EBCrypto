import { register } from './registry.js';
import { unicodeCaesarEncode, unicodeCaesarDecode, LANGUAGE_ALPHABETS, UNICODE_SCRIPTS } from './unicodeCaesar.js';
import { UNICODE_SCRIPT_LABELS, orderedUnicodeScripts } from './unicodeCaesarScripts.js';

register({
  id: 'unicodeCaesar', cat: 'classic', name: '多语种凯撒',
  desc: 'Unicode 17.0 文字分环 / 语言字母表 / 自定义字符环；各环独立取模，支持混合文本与正负大整数位移。',
  metadataVersion: 1, actionKind: 'cipher', actionVerbs: { encode: 'encrypt', decode: 'decrypt' },
  tags: ['domain:cryptography', 'purpose:confidentiality', 'data:text'],
  noAuto: true, requiresWorker: true,
  params: [
    { key: 'mode', label: '字母表模式', type: 'select', default: 'unicode', options: [
      { value: 'unicode', label: 'Unicode 文字分组（自动分环）' },
      { value: 'language', label: '语言字母表（选择预设）' },
      { value: 'custom', label: '自定义字母表（每行一环）' },
    ] },
    { key: 'script', label: '文字系统（Unicode模式）', type: 'select', default: 'all', visibleWhen: { mode: 'unicode' }, options: [
      { value: 'all', label: '全部文字（混合文本自动分环）' },
      ...orderedUnicodeScripts(UNICODE_SCRIPTS).map(value => ({ value, label: UNICODE_SCRIPT_LABELS[value]?.[0] || value })),
    ] },
    { key: 'language', label: '语言预设（语言模式）', type: 'select', default: 'en', visibleWhen: { mode: 'language' },
      options: LANGUAGE_ALPHABETS.map(({ id, label }) => ({ value: id, label })) },
    { key: 'shift', label: '位移量（十进制整数）', type: 'text', default: '3', placeholder: '3 / -3 / 100000000000000000000' },
    { key: 'alphabet', label: '自定义字母表（每行一环，不重复）', type: 'textarea', default: '', visibleWhen: { mode: 'custom' }, placeholder: '甲乙丙丁\nαβγδ' },
  ].map(param => ({ ...param, labelKey: `op.unicodeCaesar.param.${param.key}`,
    ...(param.options ? { options: param.options.map(option => ({ ...option,
      labelKey: `op.unicodeCaesar.param.${param.key}.${option.value}`,
    })) } : {}),
  })),
  encode: unicodeCaesarEncode, decode: unicodeCaesarDecode,
});
