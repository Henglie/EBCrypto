// jq255 public group arithmetic, Thomas Pornin, IACR ePrint 2022/1052.
// https://doubleodd.group/formulas-eu.html and canonical jq255 encoding.
// Formula reference: doubleodd/py-jq255 c065b2e6a98a3888d7ac749140de8bfd1f5c9663
// (Unlicense). This variable-time BigInt implementation is for public data.
// It does not implement private-key protocols, signing, or hash-to-curve.

const definitions = {
  jq255e: { p: (1n << 255n) - 18651n, n: (1n << 254n) - 131528281291764213006042413802501683931n, ap: 0n, bp: 8n, generatorU: 1n },
  jq255s: { p: (1n << 255n) - 3957n, n: (1n << 254n) + 56904135270672826811114353017034461895n, ap: 2n, bp: -1n, generatorU: 3n },
};
export const JQ255_GROUPS = Object.freeze(Object.fromEntries(Object.entries(definitions).map(([id, value]) => [id, Object.freeze({ id, ...value })])));
const mod = (x, p) => ((x % p) + p) % p;
function definition(group) {
  if (typeof group !== 'string' || !Object.hasOwn(JQ255_GROUPS, group)) throw new Error('Unknown jq255 group');
  return JQ255_GROUPS[group];
}
function power(value, exponent, p) {
  let out = 1n, base = mod(value, p);
  for (let k = exponent; k; k >>= 1n, base = base * base % p) if (k & 1n) out = out * base % p;
  return out;
}
function sqrt(value, p) {
  const x = mod(value, p);
  let root = power(x, (p + 1n) / 4n, p);
  if (p % 8n === 5n) {
    root = power(x, (p + 3n) / 8n, p);
    if (root * root % p !== x) root = root * power(2n, (p - 1n) / 4n, p) % p;
  }
  if (root * root % p !== x) throw new Error('Encoding does not represent a jq255 group element');
  return root & 1n ? p - root : root;
}
function coordinatePoint(c, e, u) {
  if (typeof e !== 'bigint' || typeof u !== 'bigint' || e < 0n || e >= c.p || u < 0n || u >= c.p) throw new Error('Non-canonical jq255 coordinates');
  const t = u * u % c.p;
  if (mod(e * e - c.bp * t * t - c.ap * t - 1n, c.p)) throw new Error('Coordinates are outside the jq255 quartic');
  return [e, 1n, u, t];
}
function pointFromU(c, u) {
  const t = u * u % c.p;
  return [sqrt(c.bp * t * t + c.ap * t + 1n, c.p), 1n, u, t];
}
function decodePoint(c, value) {
  if (typeof value !== 'string') throw new Error('Expected a jq255 encoded point, G or O');
  if (value.length > 128) throw new Error('jq255 point input exceeds 128 characters');
  const text = value.trim();
  if (/^g$/i.test(text)) {
    // The conventional jq255e generator has e=3, u=1, hence encodes -1.
    return c.id === 'jq255e' ? coordinatePoint(c, 3n, 1n) : pointFromU(c, c.generatorU);
  }
  if (/^(o|infinity)$/i.test(text)) return [1n, 1n, 0n, 0n];
  if (!/^[0-9a-f]{64}$/i.test(text)) throw new Error('Expected exactly 32 bytes of canonical jq255 encoding');
  let u = 0n;
  for (let i = 62; i >= 0; i -= 2) u = (u << 8n) | BigInt('0x' + text.slice(i, i + 2));
  if (u >= c.p) throw new Error('Non-canonical jq255 field encoding');
  return pointFromU(c, u);
}
function encodePoint(c, point) {
  const [E, Z, U] = point;
  if (Z === 0n) throw new Error('Invalid jq255 projective denominator');
  const inverse = power(Z, c.p - 2n, c.p), e = E * inverse % c.p;
  let u = U * inverse % c.p;
  if (e & 1n) u = mod(-u, c.p);
  let out = '';
  for (let i = 0; i < 32; i++, u >>= 8n) out += Number(u & 255n).toString(16).padStart(2, '0');
  return out;
}
function addPoints(c, left, right) {
  const [e1,z1,u1,t1] = left, [e2,z2,u2,t2] = right, m = x => mod(x, c.p);
  const ee=m(e1*e2), zz=m(z1*z2), uu=m(u1*u2), tt=m(t1*t2);
  const tz=m(z1*t2+t1*z2), eu=m(e1*u2+u1*e2), hd=m(zz-c.bp*tt);
  return [m((zz+c.bp*tt)*(ee+c.ap*uu)+2n*c.bp*uu*tz), m(hd*hd), m(hd*eu), m(eu*eu)];
}
function scalar(value) {
  if (typeof value !== 'bigint') {
    if (typeof value !== 'string' || value.length > 1236) throw new Error('Scalar must be a decimal or 0x integer of at most 4096 bits');
    const text = value.trim();
    if (!/^-?(?:0x[0-9a-f]+|[0-9]+)$/i.test(text)) throw new Error('Scalar must be a decimal or 0x integer');
    value = text.startsWith('-') ? -BigInt(text.slice(1)) : BigInt(text);
  }
  if ((value < 0n ? -value : value).toString(2).length > 4096) throw new Error('Scalar exceeds 4096 bits');
  return value;
}

// This is a Jacobi-quartic representative, not an affine Weierstrass (x,y).
// Simultaneously negating e and u preserves the group element.
export function jq255Decode(group, value) {
  const c=definition(group), [e,,u]=decodePoint(c,value);
  return Object.freeze({e,u});
}
export function jq255Encode(group, coordinates) {
  const c=definition(group);
  if (!coordinates || typeof coordinates !== 'object') throw new Error('Expected jq255 e,u coordinates');
  return encodePoint(c, coordinatePoint(c, coordinates.e, coordinates.u));
}
export function jq255Add(group, left, right) {
  const c=definition(group);
  return encodePoint(c,addPoints(c,decodePoint(c,left),decodePoint(c,right)));
}
export function jq255Negate(group, value) {
  const c=definition(group), point=decodePoint(c,value);
  point[2]=mod(-point[2],c.p);
  return encodePoint(c,point);
}
export function jq255Multiply(group, value, multiplier) {
  const c=definition(group); let point=decodePoint(c,value), k=mod(scalar(multiplier),c.n), out=[1n,1n,0n,0n];
  while(k){if(k&1n)out=addPoints(c,out,point);k>>=1n;if(k)point=addPoints(c,point,point);}
  return encodePoint(c,out);
}
export function jq255Run(_text, params={}) {
  const group=params.curve, c=definition(group), op=params.op||'add', P=params.P??'G';
  let result;
  if(op==='add'||op==='sub'){
    const Q=params.Q??'G';
    result=jq255Add(group,P,op==='sub'?jq255Negate(group,Q):Q);
  }else if(op==='mul'||op==='double')result=jq255Multiply(group,P,op==='double'?2n:params.k??'2');
  else throw new Error('Unknown jq255 group operation');
  return [
    `${c.id} · prime-order group / 素数阶群`,
    `Operation: ${op}`,
    `Result: ${result}`,
    `Identity: ${/^0+$/.test(result)}`,
    'Canonical 32-byte little-endian jq255 encoding; not SEC 1, do255 or EdDSA bytes.',
    '公开变时点运算 / Variable-time public arithmetic; ECDH, Schnorr and hash-to-curve protocols are not implemented here.',
  ].join('\n');
}
