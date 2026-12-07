// Editor values adapt to the existing invocation carrier; no DOM or registry.
import { INPUT_SCHEMA_VERSION, activeFieldsForDirection, inputBytes, inputError, normalizeInput, legacyInvocation } from './inputContract.js';
export { activeFieldsForDirection };
import { productFileEntries } from './productResult.js';
import { filterParams } from './secretPolicy.js';
import { readPublicParameterDomain, readOwnParameterValue } from './operationMetadata.js';
export const OBJECT_INPUT_SCHEMA = INPUT_SCHEMA_VERSION;
export const CONTROL_KINDS = Object.freeze({ TEXT:'text', BYTES_FILE:'bytes/file', SLOTS:'slots', SYMBOLS:'symbols', GRID:'grid', LIST:'list' });
const own=(value,key)=>Object.prototype.hasOwnProperty.call(value,key);
const fail=(code,message)=>{throw inputError(code,message);};
function plain(value,label){if(!value||typeof value!=='object'||![Object.prototype,null].includes(Object.getPrototypeOf(value)))fail('OBJECT_INPUT_VALUE',label+' must be a plain object');return value;}
function dense(value,label){if(!Array.isArray(value))fail('OBJECT_INPUT_VALUE',label+' must be an array');for(let i=0;i<value.length;i++)if(!own(value,i))fail('OBJECT_INPUT_VALUE',label+' must not be sparse');return value;}
export function isBytes(value){try{inputBytes(value);return true;}catch{return false;}}
export const toBytes=inputBytes;
function jsonCopy(value){
 const seen=new Set();function visit(v){if(v===null||typeof v==='string'||typeof v==='boolean'||(typeof v==='number'&&Number.isFinite(v)))return v;
 if(!v||typeof v!=='object'||seen.has(v))fail('OBJECT_INPUT_VALUE','Expected finite JSON values');seen.add(v);
 const out=Array.isArray(v)?dense(v,'items').map(visit):Object.fromEntries(Object.entries(plain(v,'item')).map(([k,x])=>[k,visit(x)]));seen.delete(v);return out;}
 return visit(value);
}
export function defineDescriptor(spec){
 plain(spec,'descriptor');
 if(!spec.opId||!['encode','decode','run'].includes(spec.direction))fail('OBJECT_INPUT_DIRECTION','Operation and execution direction required');
 if(typeof spec.controlId!=='string'||!spec.controlId||typeof spec.dataKey!=='string'||!spec.dataKey||spec.controlId===spec.dataKey)fail('OBJECT_INPUT_ID','Distinct controlId and dataKey required');
 if(!Object.values(CONTROL_KINDS).includes(spec.kind))fail('OBJECT_INPUT_KIND','Unknown editor kind');
 const slots=dense(spec.slots??[],'slots').map(slot=>{
  plain(slot,'slot');if(typeof slot.key!=='string'||!slot.key||slot.key===slot.controlId||!slot.controlId)fail('OBJECT_INPUT_SLOT','Distinct slot key/controlId required');
  const accepts=dense(slot.accepts,'accepts');if(!accepts.length||accepts.some(x=>!['text','bytes','file'].includes(x)))fail('OBJECT_INPUT_SLOT','Unsupported slot type');
  const hasDirs=own(slot,'directions')&&slot.directions!==undefined;
  if(hasDirs&&!Array.isArray(slot.directions))fail('OBJECT_INPUT_DIRECTION','Invalid slot directions');
  const directions=hasDirs?dense(slot.directions,'directions'):null;
  if(directions&&(!directions.length||directions.some(x=>!['encode','decode','run'].includes(x))||new Set(directions).size!==directions.length))fail('OBJECT_INPUT_DIRECTION','Invalid slot directions');
  return Object.freeze({...slot,accepts:Object.freeze([...accepts]),...(directions?{directions:Object.freeze([...directions])}:{}),required:slot.required===true,allowEmpty:slot.allowEmpty===true});
 });
 if(new Set(slots.map(s=>s.key)).size!==slots.length)fail('OBJECT_INPUT_SLOT','Duplicate data key');
 const grid=spec.grid?jsonCopy(spec.grid):null;
 if(grid&&(!Number.isSafeInteger(grid.rows)||!Number.isSafeInteger(grid.cols)||grid.rows<1||grid.cols<1))fail('OBJECT_INPUT_GRID','Positive grid dimensions required');
 const symbols=spec.symbols?dense(spec.symbols,'symbols').map(x=>typeof x==='string'?{id:x,token:x}:jsonCopy(x)):null;
 if(symbols&&(symbols.some(x=>typeof x.id!=='string'||!x.id||typeof x.token!=='string'||!x.token)||new Set(symbols.map(x=>x.id)).size!==symbols.length))fail('OBJECT_INPUT_SYMBOLS','Unique symbol IDs and serialization tokens required');
 const serialization=spec.serialization??'characters';
 if(!['characters','json'].includes(serialization))fail('OBJECT_INPUT_SERIALIZATION','Unsupported structured serialization');
 if(symbols&&serialization==='characters'&&symbols.some((a,i)=>symbols.some((b,j)=>i!==j&&(a.token.startsWith(b.token)||b.token.startsWith(a.token)))))fail('OBJECT_INPUT_SYMBOLS','Ambiguous symbol tokens require a declared JSON sequence parser');
 return Object.freeze({...spec,schema:OBJECT_INPUT_SCHEMA,slots:Object.freeze(slots),grid,symbols,serialization});
}
function fieldValue(raw){
 if(typeof raw==='string')return{kind:'text',value:raw};
 if(ArrayBuffer.isView(raw)||raw instanceof ArrayBuffer||Array.isArray(raw))return{kind:'bytes',value:inputBytes(raw)};
 const value=plain(raw,'field');if(!own(value,'value'))fail('OBJECT_INPUT_MISSING','Field value missing');
 return{...value,...(value.kind==='bytes'?{value:inputBytes(value.value)}:{})};
}
export function toInvocation(descriptor,view){
 plain(descriptor,'descriptor');plain(view,'view');
 if(own(view,'direction')&&view.direction!==descriptor.direction)fail('OBJECT_INPUT_DIRECTION','View direction mismatch');
 const out={schemaVersion:OBJECT_INPUT_SCHEMA,opId:descriptor.opId,direction:descriptor.direction,inputKind:'none',input:'',fields:{},params:own(view,'params')?plain(view.params,'params'):{},...(own(view,'files')?{files:view.files}:{})};
 if(descriptor.kind==='text'){
  if(!own(view,'value'))fail('OBJECT_INPUT_MISSING','Text value missing');out.inputKind='text';out.input=view.value;
 }else if(descriptor.kind==='bytes/file'){
  if(!own(view,'value'))fail('OBJECT_INPUT_MISSING','Byte value missing');
  out.inputKind=view.inputKind==='file'?'file':'bytes';out.input=out.inputKind==='bytes'?inputBytes(view.value):view.value;out.fileName=view.name;out.mime=view.mime;
 }else if(descriptor.kind==='slots'){
  const fields=plain(view.fields,'fields'),known=new Map(descriptor.slots.map(x=>[x.key,x]));
  for(const [key,raw]of Object.entries(fields)){
   const definition=known.get(key);if(!definition)fail('OBJECT_INPUT_UNKNOWN','Unknown field: '+key);
   if(definition.directions&&!definition.directions.includes(descriptor.direction))fail('INPUT_FIELD_DIRECTION','Field '+key+' is not allowed for direction: '+descriptor.direction);
   if(own(out.params,key)&&definition.mirrorParam!==key)fail('OBJECT_INPUT_CONFLICT','Parameter and field share data key: '+key);
   const value=fieldValue(raw);if(!definition.accepts.includes(value.kind))fail('OBJECT_INPUT_SLOT_KIND','Unsupported slot type: '+key);out.fields[key]=value;
  }
 }else if(descriptor.kind==='symbols'){
  const sequence=dense(view.sequence,'sequence');if(!descriptor.symbols)fail('OBJECT_INPUT_SYMBOLS','Symbol alphabet missing');
  const symbols=new Map(descriptor.symbols.map(x=>[x.id,x.token]));for(const id of sequence)if(!symbols.has(id))fail('OBJECT_INPUT_SYMBOL_UNKNOWN','Unknown symbol: '+id);
  out.inputKind='text';out.input=descriptor.serialization==='json'?JSON.stringify(sequence):sequence.map(id=>symbols.get(id)).join('');
 }else if(descriptor.kind==='grid'){
  const rows=dense(view.rows,'rows'),grid=descriptor.grid;if(!grid)fail('OBJECT_INPUT_GRID','Grid domain missing');
  if(view.order!=='row-major')fail('OBJECT_INPUT_GRID_ORDER','Grid order must be row-major');
  if(rows.length!==grid.rows||rows.some(row=>dense(row,'row').length!==grid.cols))fail('OBJECT_INPUT_GRID_SIZE','Grid dimensions differ');
  const cells=rows.map(row=>row.map(cell=>{
   if(cell===null||cell===''){if(!own(grid,'empty'))fail('OBJECT_INPUT_GRID_EMPTY','Empty cells are not allowed');return'.';}
   if(grid.cells==='boolean'){if(typeof cell!=='boolean')fail('OBJECT_INPUT_GRID_CELL','Expected a boolean cell');return cell?'1':'0';}
   if(typeof cell!=='string'&&!(typeof cell==='number'&&Number.isFinite(cell)))fail('OBJECT_INPUT_GRID_CELL','Expected text or finite number');
   const token=String(cell);if(descriptor.serialization==='characters'&&([...token].length!==1||/[\r\n.]/.test(token)))fail('OBJECT_INPUT_GRID_CELL','Cell cannot be represented without token ambiguity');return token;
  }));
  out.inputKind='text';out.input=descriptor.serialization==='json'?JSON.stringify(jsonCopy(rows)):cells.map(row=>row.join('')).join('\n');
 }else if(descriptor.kind==='list'){
  out.inputKind='text';out.input=JSON.stringify(jsonCopy(dense(view.items,'items')));
 }else fail('OBJECT_INPUT_KIND','Unsupported control');
 // This carrier-only validation cannot certify an algorithm adapter. Actual
 // consumers must still call normalizeInput with their real operation below.
 const carrier={id:descriptor.opId,params:[],[descriptor.direction]:()=>{}};
 const normalized=normalizeInput(carrier,out);
 if(descriptor.kind==='slots')for(const slot of descriptor.slots){
  if(slot.directions&&!slot.directions.includes(descriptor.direction))continue;
  const value=normalized.fields[slot.key];if(!value){if(slot.required)fail('OBJECT_INPUT_MISSING','Missing required slot: '+slot.key);continue;}
  if((value.kind==='text'?value.value.length:value.value.byteLength)===0&&!slot.allowEmpty)fail('OBJECT_INPUT_EMPTY','Empty slot: '+slot.key);
  if(slot.mirrorParam&&own(normalized.params,slot.mirrorParam)){
   const legacy=normalized.params[slot.mirrorParam];
   if(legacy!=null&&legacy!==''&&(value.kind!=='text'||legacy!==value.value))fail('OBJECT_INPUT_CONFLICT','Legacy parameter conflicts with slot: '+slot.key);
   delete normalized.params[slot.mirrorParam];
  }
 }
 for(const value of Object.values(normalized.fields))if(value.kind==='text'&&value.encoding==='utf8')delete value.encoding;
 return normalized;
}
export function fromDraft(descriptor,draft){
 plain(draft,'draft');if(draft.opId!==descriptor.opId)fail('OBJECT_INPUT_DRAFT_OP','Draft operation mismatch');
 if(draft.direction!==descriptor.direction)fail('OBJECT_INPUT_DRAFT_DIRECTION','Draft direction mismatch');
 const params=filterParams(descriptor.opId,draft.params??{},descriptor.sensitiveParams??[]).value;
 const view={...draft,params};const normalized=toInvocation(descriptor,view);
 return{...view,params:normalized.params,...(descriptor.kind==='slots'?{fields:normalized.fields}:{}),...(descriptor.kind==='bytes/file'?{value:normalized.input,name:normalized.fileName,mime:normalized.mime,inputKind:normalized.inputKind}:{})};
}
export function resultView(descriptor,result){
 plain(descriptor,'descriptor');
 if(typeof result==='string')return result;
 if(ArrayBuffer.isView(result)||result instanceof ArrayBuffer)return inputBytes(result);
 if(Array.isArray(result))return jsonCopy(result);
 plain(result,'result');
 if(!own(result,'text')&&!own(result,'files')&&!own(result,'status'))return jsonCopy(result);
 const files=productFileEntries(result);if(own(result,'files')&&files.length!==result.files.length)fail('OBJECT_INPUT_PRODUCT','Incomplete file product');
 return{...result,files:files.map(file=>({...file,bytes:inputBytes(file.bytes),size:file.bytes.length}))};
}
export function fieldFileImport(field,params={},op=null){
 const property=Object.getOwnPropertyDescriptor(field,'fileImport');
 if(!property){if('fileImport'in field)fail('OBJECT_INPUT_FILE_POLICY','File-import policy must be an own declaration');return field.accepts?.includes('bytes')?'legacy':'text';}
 if(!property.enumerable||!own(property,'value'))fail('OBJECT_INPUT_FILE_POLICY','File-import policy must be enumerable data');
 const policy=property.value;if(policy===undefined)return field.accepts?.includes('bytes')?'legacy':'text';
 if(typeof policy==='string'){if(['bytes','text','image'].includes(policy))return policy;fail('OBJECT_INPUT_FILE_POLICY','Unknown file-import policy');}
 const data=(value,label)=>{
  plain(value,label);const out=Object.create(null);
  for(const key of Reflect.ownKeys(value)){const d=Object.getOwnPropertyDescriptor(value,key);if(typeof key!=='string'||!d.enumerable||!own(d,'value'))fail('OBJECT_INPUT_FILE_POLICY','Policy must contain own JSON data');out[key]=d.value;}
  return out;
 };
 const spec=data(policy,'fileImport');if(Object.keys(spec).length!==3||!['parameter','default','choices'].every(key=>own(spec,key)))fail('OBJECT_INPUT_FILE_POLICY','Expected parameter/default/choices');
 if(typeof spec.parameter!=='string'||!spec.parameter)fail('OBJECT_INPUT_FILE_POLICY','A finite parameter key is required');
 const {values}=readPublicParameterDomain(op,spec.parameter);
 if(new Set(values.map(String)).size!==values.length||!values.includes(spec.default))fail('OBJECT_INPUT_FILE_POLICY','Policy default is outside the parameter domain');
 const choices=data(spec.choices,'fileImport choices');
 if(!Object.keys(choices).length||Object.entries(choices).some(([key,value])=>!values.some(v=>String(v)===key)||!['bytes','text','image'].includes(value))||!own(choices,String(spec.default)))fail('OBJECT_INPUT_FILE_POLICY','Invalid finite file-import choices');
 const value=readOwnParameterValue(op,params,spec.parameter,spec.default);
 if(!values.includes(value)||!own(choices,String(value)))fail('OBJECT_INPUT_FILE_POLICY','Unsupported file-import mode: '+String(value));
 return choices[String(value)];
}
export function operationFieldInvocation(op,fields,params={},direction='run'){
 const mode=readOwnParameterValue(op,params,'mode',undefined);
 const dirFields=activeFieldsForDirection(op,direction);
 const active=dirFields.filter(f=>!f.mode||String(f.mode).split(',').includes(mode));
 const activeKeys=new Set(active.map(f=>f.key));
 if(fields&&typeof fields==='object'&&!Array.isArray(fields)){
  for(const key of Object.keys(fields)){
   const declared=(op.fields||[]).find(f=>f.key===key);
   if(declared&&!activeKeys.has(key)&&Array.isArray(declared.directions)&&!declared.directions.includes(direction)){
    fail('INPUT_FIELD_DIRECTION',`Field ${key} is not allowed for direction: ${direction}`);
   }
  }
 }
 for(const field of active)fieldFileImport(field,params,op);
 const descriptor=defineDescriptor({opId:op.id,direction,kind:'slots',controlId:'operation-fields',dataKey:'fields',slots:active.map(f=>({...f,controlId:'field-'+f.key,accepts:[...new Set([...f.accepts,...(f.accepts.includes('bytes')?['file']:[])])],allowEmpty:f.allowEmpty!==false}))});
 return legacyInvocation(op,normalizeInput(op,toInvocation(descriptor,{fields,params})));
}
