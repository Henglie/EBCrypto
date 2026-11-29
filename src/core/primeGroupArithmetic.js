// RFC 9496 prime-order group abstractions. Encodings are not SEC 1 or EdDSA.
import { ristretto255 } from './lib/nobleGroups/curves/ed25519.js';
import { decaf448 } from './lib/nobleGroups/curves/ed448.js';
export const PRIME_GROUPS=Object.freeze({ristretto255:ristretto255.Point,decaf448:decaf448.Point});
export function groupDecode(group,value){const Point=PRIME_GROUPS[group];if(!Point)throw new Error('Unknown prime-order group');const text=String(value??'').trim();if(/^g$/i.test(text))return Point.BASE;if(/^(o|infinity)$/i.test(text))return Point.ZERO;const width=group==='ristretto255'?64:112;if(text.length!==width||!/^[0-9a-f]+$/i.test(text))throw new Error(`Expected exactly ${width/2} bytes of canonical group encoding`);return Point.fromHex(text);}
export function groupRun(_text,params={}){const group=params.curve,Point=PRIME_GROUPS[group];if(!Point)throw new Error('Unknown group');const P=groupDecode(group,params.P??'G'),op=params.op||'add';let R;
 if(op==='add'||op==='sub'){const Q=groupDecode(group,params.Q??'G');R=op==='add'?P.add(Q):P.subtract(Q);}
 else if(op==='mul'||op==='double'){const raw=op==='double'?'2':String(params.k??'2').trim();if(raw.length>1236||!/^-(?:0x[0-9a-f]+|[0-9]+)$|^(?:0x[0-9a-f]+|[0-9]+)$/i.test(raw))throw new Error('Invalid scalar');let k=op==='double'?2n:raw.startsWith('-')?-BigInt(raw.slice(1)):BigInt(raw);if(k.toString(2).replace('-','').length>4096)throw new Error('Scalar exceeds 4096 bits');k=((k%Point.Fn.ORDER)+Point.Fn.ORDER)%Point.Fn.ORDER;R=P.multiplyUnsafe(k);}
 else throw new Error('Unknown group operation');
 return [`${group} · RFC 9496`,`Operation: ${op}`,`Result: ${R.toHex()}`,`Identity: ${R.equals(Point.ZERO)}`,'Canonical prime-order group encoding; not an Edwards point or signature encoding.'].join('\n');
}
