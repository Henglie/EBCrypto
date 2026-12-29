// Public point arithmetic: SEC 1 v2 §§2.2–2.3, SEC 2 and RFC 5639.
// This variable-time calculator is not a secret-key signing implementation.
import { NAMED_CURVES } from './namedCurveData.js';
import { EXTENDED_CURVES } from './extendedCurveData.js';
import { HISTORICAL_CURVES } from './historicalCurveData.js';
import { RESEARCH_CURVES } from './researchCurveData.js';

const byName = new Map();
for (const curve of [...NAMED_CURVES, ...EXTENDED_CURVES, ...HISTORICAL_CURVES, ...RESEARCH_CURVES]) for (const name of [curve.id, ...curve.aliases]) {
  if (byName.has(name.toLowerCase()) && byName.get(name.toLowerCase()) !== curve) throw new Error('Duplicate curve alias');
  byName.set(name.toLowerCase(), curve);
}
export const namedCurve = name => byName.get(String(name).trim().toLowerCase()) || null;
export const curveBits = c => c.model === 'binary' ? c.m : c.p.toString(2).length;
const mod = (a, p) => ((a % p) + p) % p;
function primeInverse(a, p) {
  let x = mod(a, p), y = p, u = 1n, v = 0n;
  while (x) { const q = y / x; [y, x] = [x, y - q * x]; [v, u] = [u, v - q * u]; }
  if (y !== 1n) throw new Error('Non-invertible field element');
  return mod(v, p);
}
const degree = value => value.toString(2).length - 1;
const quadraticBases = new WeakMap();
function binaryReduce(value, c) {
  if (value < 0n) throw new Error('Negative binary-field element');
  for (let d = degree(value); d >= c.m; d = degree(value)) value ^= c.polynomial << BigInt(d - c.m);
  return value;
}
function binaryMultiply(a, b, c) {
  let value = 0n;
  while (b) { if (b & 1n) value ^= a; b >>= 1n; a <<= 1n; if ((a >> BigInt(c.m)) & 1n) a ^= c.polynomial; }
  return value;
}
function binaryInverse(a, c) {
  if (!a) throw new Error('Non-invertible field element');
  let u = a, v = c.polynomial, x = 1n, y = 0n;
  while (u !== 1n) {
    if (!u) throw new Error('Non-invertible field element');
    let d = degree(u) - degree(v);
    if (d < 0) { [u, v] = [v, u]; [x, y] = [y, x]; d = -d; }
    u ^= v << BigInt(d); x ^= y << BigInt(d);
  }
  return binaryReduce(x, c);
}
function binaryQuadratic(beta,c){
  let basis=quadraticBases.get(c);
  if(!basis){
    basis=[];
    for(let i=0;i<c.m;i++){
      const e=1n<<BigInt(i);let value=binaryMultiply(e,e,c)^e,combination=e;
      while(value){const bit=degree(value),row=basis[bit];if(!row){basis[bit]=[value,combination];break;}value^=row[0];combination^=row[1];}
    }
    quadraticBases.set(c,basis);
  }
  let value=beta,z=0n;while(value){const row=basis[degree(value)];if(!row)throw new Error('Compressed point has no binary root');value^=row[0];z^=row[1];}return z;
}
export function curveOnPoint(c, point) {
  if (point === null) return true;
  if (!Array.isArray(point) || point.length !== 2 || point.some(v => typeof v !== 'bigint' || v < 0n)) return false;
  const [x, y] = point;
  if (c.model === 'binary') {
    if (x >= 1n << BigInt(c.m) || y >= 1n << BigInt(c.m)) return false;
    const mul = (a, b) => binaryMultiply(a, b, c), xx = mul(x, x);
    return (mul(y, y) ^ mul(x, y)) === (mul(xx, x) ^ mul(c.a, xx) ^ c.b);
  }
  if (x >= c.p || y >= c.p) return false;
  if (c.model === 'edwards') return mod(c.a*x*x + y*y - 1n - c.d*x*x*y*y,c.p) === 0n;
  if (c.model === 'montgomery') return mod(c.B*y*y - x*x*x - c.A*x*x - x,c.p) === 0n;
  return mod(y * y - x * x * x - c.a * x - c.b, c.p) === 0n;
}
export function curveNegate(c, point) {
  if (c.model === 'edwards') return point === null ? null : [mod(-point[0],c.p),point[1]];
  return point === null ? null : [point[0], c.model === 'binary' ? point[0] ^ point[1] : mod(-point[1], c.p)];
}
function addUnchecked(c, P, Q) {
  if (P === null) return Q === null ? null : [...Q];
  if (Q === null) return [...P];
  const [x, y] = P, [u, v] = Q;
  if (c.model === 'edwards') {
    const d = mod(c.d*x*u*y*v,c.p), X=mod((x*v+y*u)*primeInverse(1n+d,c.p),c.p), Y=mod((y*v-c.a*x*u)*primeInverse(1n-d,c.p),c.p);
    return X===0n&&Y===1n ? null : [X,Y];
  }
  if (c.model === 'binary') {
    const mul = (a, b) => binaryMultiply(a, b, c), div = (a, b) => mul(a, binaryInverse(b, c));
    if (x === u) {
      if (y !== v || !x) return null;
      const s = x ^ div(y, x), X = mul(s, s) ^ s ^ c.a;
      return [X, mul(x, x) ^ mul(s ^ 1n, X)];
    }
    const s = div(y ^ v, x ^ u), X = mul(s, s) ^ s ^ x ^ u ^ c.a;
    return [X, mul(s, x ^ X) ^ X ^ y];
  }
  if (x === u && (y !== v || y === 0n)) return null;
  if (c.model === 'montgomery') {
    const s=x===u ? mod((3n*x*x+2n*c.A*x+1n)*primeInverse(2n*c.B*y,c.p),c.p) : mod((v-y)*primeInverse(u-x,c.p),c.p);
    const X=mod(c.B*s*s-c.A-x-u,c.p);return [X,mod(s*(x-X)-y,c.p)];
  }
  const s = x === u ? mod((3n * x * x + c.a) * primeInverse(2n * y, c.p), c.p)
    : mod((v - y) * primeInverse(u - x, c.p), c.p);
  const X = mod(s * s - x - u, c.p);
  return [X, mod(s * (x - X) - y, c.p)];
}
export function curveAdd(c, P, Q) {
  if (!curveOnPoint(c, P) || !curveOnPoint(c, Q)) throw new Error('Point is outside this curve');
  return addUnchecked(c, P, Q);
}
export function curveMultiply(c, point, scalar) {
  if (!curveOnPoint(c, point) || typeof scalar !== 'bigint') throw new Error('Invalid point or scalar');
  let k = scalar < 0n ? -scalar : scalar, P = scalar < 0n ? curveNegate(c, point) : point, out = null;
  if (k.toString(2).length > 4096) throw new Error('Scalar exceeds 4096 bits');
  // Do not reduce modulo n: an on-curve point need not belong to the base subgroup.
  while (k) { if (k & 1n) out = addUnchecked(c, out, P); k >>= 1n; if (k) P = addUnchecked(c, P, P); }
  return out;
}
function power(a, n, p) { let r = 1n; for (a = mod(a, p); n; n >>= 1n, a = a * a % p) if (n & 1n) r = r * a % p; return r; }
function primeSqrt(a, p) {
  a = mod(a, p); if (!a) return 0n;
  if (power(a, (p - 1n) / 2n, p) !== 1n) throw new Error('Compressed point has no square root');
  if (p % 4n === 3n) return power(a, (p + 1n) / 4n, p);
  let q = p - 1n, s = 0; while (!(q & 1n)) { q >>= 1n; s++; }
  let z = 2n; while (power(z, (p - 1n) / 2n, p) === 1n) z++;
  let x = power(a, (q + 1n) / 2n, p), t = power(a, q, p), b = power(z, q, p), m = s;
  while (t !== 1n) {
    let i = 1, v = t * t % p; while (v !== 1n && i < m) { v = v * v % p; i++; }
    if (i === m) throw new Error('Compressed point has no square root');
    const d = power(b, 1n << BigInt(m - i - 1), p); x = x * d % p; b = d * d % p; t = t * b % p; m = i;
  }
  return x;
}
export function curveDecode(c, value) {
  let text = String(value ?? '').trim();
  if (text.length > 2048) throw new Error('Point input exceeds 2048 characters');
  if (/^g$/i.test(text)) return [c.Gx, c.Gy];
  if (/^(o|infinity|00)$/i.test(text)) return null;
  if (['edwards','montgomery'].includes(c.model) && !/[,;]/.test(text)) throw new Error('This curve model uses full affine coordinates x,y; protocol encodings are separate');
  let point;
  if (/[,;]/.test(text)) {
    const parts = text.split(/[,;]/).map(x => x.trim());
    if (parts.length !== 2 || parts.some(x => !/^(?:0x[0-9a-f]+|[0-9]+)$/i.test(x))) throw new Error('Use decimal or 0x coordinates x,y');
    point = parts.map(BigInt);
  } else {
    text = text.replace(/^0x/i, '').replace(/\s/g, '').toLowerCase();
    const width = Math.ceil(curveBits(c) / 8) * 2;
    if (!/^[0-9a-f]+$/.test(text)) throw new Error('Invalid point encoding');
    if (text.length === width * 2) text = '04' + text;
    if (text.startsWith('04') && text.length === width * 2 + 2) point = [BigInt('0x' + text.slice(2, width + 2)), BigInt('0x' + text.slice(width + 2))];
    else if (/^0[23]/.test(text) && text.length === width + 2) {
      const x = BigInt('0x' + text.slice(2)), bit = BigInt(text[1]) & 1n; let y;
      if (c.model === 'binary') {
        if (x >= 1n << BigInt(c.m)) throw new Error('Non-canonical field coordinate');
        const mul = (a, b) => binaryMultiply(a, b, c), square = a => mul(a, a);
        if (!x) { if (bit) throw new Error('Invalid binary point parity'); y = c.b; for (let i = 0; i < c.m - 1; i++) y = square(y); }
        else {
          const beta = x ^ c.a ^ mul(c.b, binaryInverse(square(x), c));
          let z = beta;
          if(c.m&1){for (let i = 1; i <= (c.m - 1) / 2; i++) z = square(square(z)) ^ beta;}
          else z=binaryQuadratic(beta,c);
          if ((square(z) ^ z) !== beta) throw new Error('Compressed point has no binary root');
          if ((z & 1n) !== bit) z ^= 1n; y = mul(x, z);
        }
      } else {
        if (x >= c.p) throw new Error('Non-canonical field coordinate');
        y = primeSqrt(x * x * x + c.a * x + c.b, c.p); if ((y & 1n) !== bit) y = mod(-y, c.p);
        if ((y & 1n) !== bit) throw new Error('Invalid point parity');
      }
      point = [x, y];
    } else throw new Error('Expected exact SEC 1 point width');
  }
  if (!curveOnPoint(c, point)) throw new Error('Point is outside this curve');
  if(c.model==='edwards'&&point[0]===0n&&point[1]===1n)return null;
  return point;
}
export function curveEncode(c, point, compressed = false) {
  if (!curveOnPoint(c, point)) throw new Error('Point is outside this curve');
  if (point === null) return '00';
  if (['edwards','montgomery'].includes(c.model)) return `0x${point[0].toString(16)},0x${point[1].toString(16)}`;
  const width = Math.ceil(curveBits(c) / 8) * 2, [x, y] = point, hex = v => v.toString(16).padStart(width, '0');
  const bit = c.model === 'binary' ? (x ? binaryMultiply(y, binaryInverse(x, c), c) & 1n : 0n) : y & 1n;
  return compressed ? (bit ? '03' : '02') + hex(x) : '04' + hex(x) + hex(y);
}
export function namedCurveRun(_text, params = {}) {
  const c = namedCurve(params.curve); if (!c) throw new Error('Unknown named curve');
  const operation = params.op || 'add', P = curveDecode(c, params.P ?? 'G'); let R;
  if (operation === 'add' || operation === 'sub') { const Q = curveDecode(c, params.Q ?? 'G'); R = curveAdd(c, P, operation === 'sub' ? curveNegate(c, Q) : Q); }
  else if (operation === 'mul' || operation === 'double') {
    const value = operation === 'double' ? '2' : String(params.k ?? '2').trim();
    if (value.length > 1236 || !/^-?(?:0x[0-9a-f]+|[0-9]+)$/i.test(value)) throw new Error('Invalid scalar; use decimal or 0x hex');
    const scalar = value.startsWith('-') ? -BigInt(value.slice(1)) : BigInt(value);
    R = curveMultiply(c, P, operation === 'double' ? 2n : scalar);
  } else throw new Error('Unknown point operation');
  const fullCoordinates=['edwards','montgomery'].includes(c.model);
  return [`=== ECC 点运算 / Point arithmetic ===`, `Curve: ${c.id} (${c.source})`, `Model: ${c.model}; field bits: ${curveBits(c)}; cofactor h: ${c.h}`, `P: ${curveEncode(c, P)}`, `Operation: ${operation}`, R === null ? '结果 / Result: Identity (O)' : fullCoordinates ? `结果 / Affine result: ${curveEncode(c,R)}\n  x = ${R[0]}\n  y = ${R[1]}` : `结果 / Result:\n  非压缩 / Uncompressed: ${curveEncode(c, R)}\n  压缩 / Compressed: ${curveEncode(c, R, true)}\n  x = ${R[0]}\n  y = ${R[1]}`, 'Point arithmetic only; signature and key-agreement suites have separate parameter policies.'].join('\n');
}
