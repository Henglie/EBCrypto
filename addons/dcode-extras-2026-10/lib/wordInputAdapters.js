import { namedTextFields, namedOperand } from '../../../src/core/namedTextFields.js';
import { inputError } from '../../../src/core/inputContract.js';
const fail=(code,message)=>{throw inputError(code,message);};
const separator=/^\s*={3,}\s*$/m;
export const wordQueryFields = [
  namedOperand('query', '查询 / Query', { allowEmpty: true, rows: 5, sample: 'C.T', placeholder: '模式/条件：如 C.T（pattern）、listen（anagram）、slate:gybbb（wordle）或字母网格（boggle）' }),
  namedOperand('dictionary', '词表 / Dictionary', { rows: 8, sample: 'CAT\nCOT\nCUT\nCOAT', placeholder: '每行一个候选词，如：\nCAT\nCOT\nCUT\nCOAT' }),
];
export function wordQueryInput(input, params = {}) {
  const fields = namedTextFields(input, params, ['query','dictionary']);
  if (fields) return fields;
  const parts = String(input ?? '').split(separator);
  if (parts.length !== 2) fail('INPUT_FORMAT', 'Use query, a line ===, and the supplied dictionary; or provide query and dictionary fields.');
  return { query: parts[0], dictionary: parts[1] };
}
export function wordQueryToFields(input) {
  const text=String(input??'');
  if (!separator.test(text)) return { query:text, dictionary:'' };
  return wordQueryInput(text);
}
export const wordLadderFields = [
  namedOperand('start', '起始词 / Start word', { rows: 3, sample: 'cat', placeholder: '起始词（2..8 个英文字母），如 cat' }),
  namedOperand('target', '目标词 / Target word', { rows: 3, sample: 'dog', placeholder: '目标词（与起始词同长），如 dog' }),
];
function parsePair(value) {
  const match=String(value??'').trim().toLowerCase().match(/^([a-z]+)\s*[,>→-]+\s*([a-z]+)$/);
  if(!match)fail('INPUT_FORMAT','Use start,target (for example cat,dog), or separate start and target fields.');
  return { start:match[1], target:match[2] };
}
export function wordLadderInput(input, params = {}) {
  const fields=namedTextFields(input,params,['start','target']);
  if(!fields)return parsePair(params.pair||input||'');
  const pair={start:fields.start.trim().toLowerCase(),target:fields.target.trim().toLowerCase()};
  if(!/^[a-z]+$/.test(pair.start)||!/^[a-z]+$/.test(pair.target))fail('INPUT_FORMAT','Each endpoint must contain one ASCII letter word.');
  if(params.pair!=null&&String(params.pair)!==''){
    const legacy=parsePair(params.pair);
    if(legacy.start!==pair.start||legacy.target!==pair.target)fail('INPUT_CONFLICT','Named word endpoints conflict with the legacy pair parameter.');
  }
  return pair;
}
export function wordLadderToFields(input,params={}) {
  const text=String(params.pair||input||'');
  if(!text.trim())return {start:'',target:''};
  try{return parsePair(text);}catch{return {start:text,target:''};}
}
