// Schnorr NIZK: RFC 8235 §3, explicit P-256/SHA256 LP32 profile below.
// Batched DLEQ: RFC 9497 §§2.2,4.1; verified errata 8392 and 8720.
// Proof payloads contain only public statement/commitment/response values.
import { register } from './registry.js';
import { randomBytes } from './randSource.js';
import { p256 } from './lib/nobleGroups/curves/nist.js';
import { ristretto255, ristretto255_hasher } from './lib/nobleGroups/curves/ed25519.js';
import { sha256, sha512 } from './lib/nobleGroups/hashes/sha2.js';
import { concatBytes, bytesToHex, hexToBytes, bytesToNumberBE, bytesToNumberLE, numberToBytesBE, numberToBytesLE } from './lib/nobleGroups/curves/utils.js';

const utf8 = value => new TextEncoder().encode(value);
const SP = p256.Point, RP = ristretto255.Point;
const SCHNORR_PROFILE = 'Schnorr-P256-SHA256-LP32-v1';
const DLEQ_PROFILE = 'RFC9497-ristretto255-SHA512-VOPRF-DLEQ';
const context = concatBytes(utf8('OPRFV1-'),new Uint8Array([1]),utf8('-ristretto255-SHA512'));
const dst = concatBytes(utf8('HashToScalar-'),context);
const mod=(value,order)=>((value%order)+order)%order;
const frame=(bytes,width)=>concatBytes(numberToBytesBE(bytes.length,width),bytes);
function object(value,keys){if(!value||typeof value!=='object'||Array.isArray(value)||Object.getPrototypeOf(value)!==Object.prototype||Object.keys(value).length!==keys.length||keys.some(key=>!Object.hasOwn(value,key)))throw new Error('Unexpected proof/statement fields');return value;}
function json(text){if(typeof text!=='string'||text.length>65536)throw new Error('JSON must be text, at most 64 KiB');try{return JSON.parse(text);}catch{throw new Error('Invalid proof/statement JSON');}}
function hex(text,size){if(typeof text!=='string'||text.length!==size*2||!/^[0-9a-f]+$/i.test(text))throw new Error(`Expected exactly ${size} bytes of hex`);return hexToBytes(text);}
function scalar(text,Point,little=false,nonzero=false){const bytes=hex(text,32),n=little?bytesToNumberLE(bytes):bytesToNumberBE(bytes);if(n>=Point.Fn.ORDER||(nonzero&&n===0n))throw new Error('Scalar outside its canonical range');return n;}
function randomScalar(Point){const bits=Point.Fn.ORDER.toString(2).length;for(let i=0;i<256;i++){const bytes=randomBytes(32);bytes[0]&=255>>>(256-bits);const n=bytesToNumberBE(bytes);if(n>0n&&n<Point.Fn.ORDER)return n;}throw new Error('Random source did not produce a nonzero scalar');}
const nonce=(value,Point,little)=>value==null||value===''?randomScalar(Point):scalar(value,Point,little,true);
function publicPoint(Point,text){const P=Point.fromBytes(hex(text,Point===RP?32:33));P.assertValidity();if(P.equals(Point.ZERO))throw new Error('Public point must not be the identity');return P;}
function labels(userId,info){if(typeof userId!=='string'||typeof info!=='string')throw new Error('User ID and context must be text');const id=utf8(userId),extra=utf8(info);if(!id.length||id.length>256||extra.length>4096)throw new Error('User ID must be 1..256 UTF-8 bytes; context at most 4096 bytes');return [id,extra];}
function schnorrChallenge(V,A,userId,info){return bytesToNumberBE(sha256(concatBytes(...[SP.BASE.toBytes(),V.toBytes(),A.toBytes(),...labels(userId,info)].map(b=>frame(b,4)))));}
export function schnorrProve(userId,witness,info='',fixedNonce=''){
  labels(userId,info);const a=scalar(witness,SP,false,true),v=nonce(fixedNonce,SP,false),A=SP.BASE.multiply(a),V=SP.BASE.multiply(v),c=schnorrChallenge(V,A,userId,info),r=mod(v-a*c,SP.Fn.ORDER);
  return {statement:{profile:SCHNORR_PROFILE,publicKey:A.toHex(),userId,info},proof:{commitment:V.toHex(),response:bytesToHex(numberToBytesBE(r,32))}};
}
export function schnorrVerify(statement,proof){object(statement,['profile','publicKey','userId','info']);object(proof,['commitment','response']);if(statement.profile!==SCHNORR_PROFILE)throw new Error('Unsupported Schnorr profile');const A=publicPoint(SP,statement.publicKey),V=publicPoint(SP,proof.commitment),r=scalar(proof.response,SP),c=schnorrChallenge(V,A,statement.userId,statement.info);return SP.BASE.multiplyUnsafe(r).add(A.multiplyUnsafe(c%SP.Fn.ORDER)).equals(V);}
function dleqInput(C){if(!Array.isArray(C)||C.length<1||C.length>64||C.some(x=>typeof x!=='string'))throw new Error('DLEQ requires 1..64 public points');return C.map(value=>publicPoint(RP,value));}
const hashScalar = bytes => ristretto255_hasher.hashToScalar(bytes,{DST:dst});
function composites(B,C,D){const seed=sha512(concatBytes(frame(B.toBytes(),2),frame(concatBytes(utf8('Seed-'),context),2)));let M=RP.ZERO,Z=RP.ZERO;for(let i=0;i<C.length;i++){const d=hashScalar(concatBytes(frame(seed,2),numberToBytesBE(i,2),frame(C[i].toBytes(),2),frame(D[i].toBytes(),2),utf8('Composite')));M=M.add(C[i].multiplyUnsafe(d));Z=Z.add(D[i].multiplyUnsafe(d));}return [M,Z];}
const challenge=(B,M,Z,T2,T3)=>hashScalar(concatBytes(...[B,M,Z,T2,T3].map(point=>frame(point.toBytes(),2)),utf8('Challenge')));
export function dleqProve(points,witness,fixedNonce=''){
  const C=dleqInput(points),k=scalar(witness,RP,true,true),r=nonce(fixedNonce,RP,true),B=RP.BASE.multiply(k),D=C.map(P=>P.multiply(k)),[M,Z]=composites(B,C,D),T2=RP.BASE.multiply(r),T3=M.multiplyUnsafe(r),c=challenge(B,M,Z,T2,T3),s=mod(r-c*k,RP.Fn.ORDER);
  return {statement:{profile:DLEQ_PROFILE,B:B.toHex(),C:C.map(P=>P.toHex()),D:D.map(P=>P.toHex())},proof:bytesToHex(concatBytes(numberToBytesLE(c,32),numberToBytesLE(s,32)))};
}
export function dleqVerify(statement,proof){object(statement,['profile','B','C','D']);if(statement.profile!==DLEQ_PROFILE)throw new Error('Unsupported DLEQ profile');const B=publicPoint(RP,statement.B),C=dleqInput(statement.C),D=dleqInput(statement.D);if(C.length!==D.length)throw new Error('DLEQ point lists must have equal lengths');hex(proof,64);const c=scalar(proof.slice(0,64),RP,true),s=scalar(proof.slice(64),RP,true),[M,Z]=composites(B,C,D),T2=RP.BASE.multiplyUnsafe(s).add(B.multiplyUnsafe(c)),T3=M.multiplyUnsafe(s).add(Z.multiplyUnsafe(c));return challenge(B,M,Z,T2,T3)===c;}
function parsePair(text,p){if(p.fields!=null){if(String(text??'').trim())throw new Error('Use either named input fields or a JSON envelope');object(p.fields,['statement','proof']);const get=key=>{const v=p.fields[key];if(typeof v==='string')return v;if(v&&v.kind==='text'&&typeof v.value==='string')return v.value;throw new Error('Proof input fields require UTF-8 text');};return {statement:json(get('statement')),proof:get('proof')};}const value=object(json(String(text??'')),['statement','proof']);return {statement:value.statement,proof:typeof value.proof==='string'?value.proof:JSON.stringify(value.proof)};}
function product(value,prefix){const text=JSON.stringify(value,null,2);return {text,files:[{name:prefix+'-statement.json',mime:'application/json',bytes:utf8(JSON.stringify(value.statement,null,2))},{name:prefix+'-proof.'+(typeof value.proof==='string'?'hex':'json'),mime:typeof value.proof==='string'?'text/plain':'application/json',bytes:utf8(typeof value.proof==='string'?value.proof:JSON.stringify(value.proof,null,2))}]};}
const fields=[{key:'statement',label:'公开陈述 JSON',labelKey:'op.zk.statement',accepts:['text'],fileImport:'text',rows:5,placeholder:'Public statement JSON'}, {key:'proof',label:'证明',labelKey:'op.zk.proof',accepts:['text'],fileImport:'text',rows:5,placeholder:'Proof JSON / DLEQ hex'}];
const common={metadataVersion:1,actionKind:'proof',tags:['domain:cryptography','purpose:knowledge-proof'],cat:'zeroKnowledge',io:'text',autoRun:false};
const secret=(little=false)=>[{key:'witness',label:little?'秘密见证 k（32B小端hex）':'秘密见证 a（32B大端hex）',labelKey:little?'op.zk.witnessLE':'op.zk.witnessBE',type:'text',sensitive:true,default:''},{key:'nonce',label:'复算 nonce（留空安全随机）',labelKey:'op.zk.nonce',type:'text',sensitive:true,default:''}];
register({...common,id:'schnorrProof',family:'schnorrZk',familyLabel:'prove',name:'Schnorr 零知识证明生成',desc:'P-256/SHA-256离散对数知识证明；主输入UserID，秘密见证与nonce仅作参数。公开陈述和证明分开导出。RFC8235 LP32明确序列化配置。',actionVerbs:{run:'prove'},params:[...secret(),{key:'info',label:'上下文 OtherInfo',labelKey:'op.zk.info',type:'text',default:''}],run:(text,p={})=>product(schnorrProve(String(text),p.witness,p.info||'',p.nonce),'schnorr')});
register({...common,id:'schnorrProofVerify',family:'schnorrZk',familyLabel:'verify',name:'Schnorr 零知识证明验证',desc:'分别输入预期公开陈述和证明；验证知识证明与UserID/上下文的绑定，无需秘密见证。',actionVerbs:{run:'verify'},fieldsMode:'slots',fields,params:[],run:(text,p={})=>{const v=parsePair(text,p);return JSON.stringify({valid:schnorrVerify(v.statement,json(v.proof)),profile:SCHNORR_PROFILE});}});
register({...common,id:'dleqProof',family:'dleqZk',familyLabel:'prove',name:'DLEQ 批量零知识证明生成',desc:'RFC9497 ristretto255-SHA512批量等离散对数证明；主输入每行一个规范公开点C，生成B=kG和D=kC的公开陈述及64B证明，支持1–64项。',actionVerbs:{run:'prove'},params:secret(true),run:(text,p={})=>{if(String(text).length>8192)throw new Error('Public point list exceeds input limit');const C=String(text).trim().split(/\r?\n/).map(s=>s.trim());return product(dleqProve(C,p.witness,p.nonce),'dleq');}});
register({...common,id:'dleqProofVerify',family:'dleqZk',familyLabel:'verify',name:'DLEQ 批量零知识证明验证',desc:'RFC9497 VOPRF上下文中的等离散对数证明验证；公开陈述JSON和64B证明hex各用独立输入框，不需要私钥或见证。',actionVerbs:{run:'verify'},fieldsMode:'slots',fields,params:[],run:(text,p={})=>{const v=parsePair(text,p);return JSON.stringify({valid:dleqVerify(v.statement,v.proof.trim()),profile:DLEQ_PROFILE});}});
