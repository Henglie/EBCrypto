// Brainpool prime-field parameters and object identifiers: RFC 5639 §§3–4.
// Parameter storage remains shared with the public point-arithmetic catalogue.
import { NAMED_CURVES } from './namedCurveData.js';

export const BRAINPOOL_PROTOCOL_IDS = Object.freeze([
  'brainpoolP160r1', 'brainpoolP160t1', 'brainpoolP192r1', 'brainpoolP192t1',
  'brainpoolP224r1', 'brainpoolP224t1', 'brainpoolP256r1', 'brainpoolP256t1',
  'brainpoolP320r1', 'brainpoolP320t1', 'brainpoolP384r1', 'brainpoolP384t1',
  'brainpoolP512r1', 'brainpoolP512t1',
]);
const records = BRAINPOOL_PROTOCOL_IDS.map(id => {
  const curve = NAMED_CURVES.find(record => record.id === id);
  if (!curve || curve.model !== 'weierstrass' || BigInt(curve.h) !== 1n || !curve.oid) {
    throw new Error('Incomplete Brainpool protocol parameters: ' + id);
  }
  return curve;
});
export const BRAINPOOL_PROTOCOL_CURVES = Object.freeze(Object.fromEntries(records.map(curve => [curve.id, Object.freeze({
  name: curve.id, std: 'RFC 5639 §§3–4',
  p: curve.p, a: curve.a, b: curve.b, n: curve.n, h: 1n, Gx: curve.Gx, Gy: curve.Gy,
})])));
export const BRAINPOOL_PROTOCOL_OIDS = Object.freeze(Object.fromEntries(records.map(curve => [curve.id, Object.freeze(curve.oid.split('.').map(Number))])));
export const BRAINPOOL_PROTOCOL_OPTIONS = Object.freeze(records.map(curve => Object.freeze({
  value: curve.id, label: curve.id + (curve.p.toString(2).length < 256 ? ' (legacy / compatibility)' : ' (RFC 5639)'),
})));
