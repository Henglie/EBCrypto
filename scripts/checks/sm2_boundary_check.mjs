import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { sm2Sign, sm2Verify, sm2Encrypt, sm2Decrypt, CURVE } from '../../src/core/sm2.js';

// Sign: GB/T 32918.2-2016 §5.5, §6, §7 and App A.2.
// Encrypt: GB/T 32918.4-2016 §6–7. Wire for the reference differs only by the explicit 04 SEC1 prefix.
const n = 0xfffffffeffffffffffffffffffffffff7203df6b21c6052b53bbf40939d54123n;
const dAppA = 0x3945208f7b2144b13f36e38ac6d39f95889393692860b51a42fb81ef4df7c5b8n;
const kAppA = 0x59276e27d506861a16680f3ad9c02dccef3cc1fa3cdbe4ce6d54b80deac1bc21n;
const official = 'f5a03b0648d2c4630eeac513e1bb81a15944da3827d5b74143ac7eaceee720b3b1b6aa29df212fd8763182bc0d421ca1bb9038fd1f7f42d4840b69c485bbc1aa';
const buf = h => Buffer.from(h, 'hex');
const hex = b => Buffer.from(b).toString('hex');
const text = s => Buffer.from(s).toString('hex');
const big = v => BigInt(`0x${v}`);
const scalar = v => v.toString(16).padStart(64, '0');
const standardUid = text('1234567812345678');
const sample = text('SM2 boundary fixture');
const maxUid = text('甲'.repeat(2730) + 'A');
const row = (mode, id, d, k, message = sample, uid = standardUid) => ({ id: `${mode}/${id}`, mode, d: scalar(d), k: scalar(k), message, uid });
const common = mode => [
  row(mode, 'normal-1', dAppA, kAppA, text('message digest')),
  row(mode, 'normal-2', 42n, 43n, '000102ff', text('Alice')),
  row(mode, 'normal-3', 100n, 101n, text('标准对齐\n中文'), text('用户甲')),
  row(mode, 'd-min', 1n, 3n),
  row(mode, 'd-max', mode === 'sign' ? n - 2n : n - 1n, 5n),
  row(mode, 'k-min', 11n, 1n),
  row(mode, 'k-max', 11n, n - 1n),
];
const cases = [
  ...common('sign'),
  row('sign', 'id-empty-core', 11n, 3n, sample, ''),
  row('sign', 'id-8191-bytes', 11n, 3n, sample, maxUid),
  ...common('c1c3c2'), ...common('c1c2c3'),
];
assert.equal(CURVE.n, n);
assert.equal(buf(maxUid).length, 8191);

const python = process.env.SM2_TEST_PYTHON || (process.platform === 'win32' ? 'py' : 'python3');
const prefix = process.platform === 'win32' && !process.env.SM2_TEST_PYTHON ? ['-3.11'] : [];
function runReference(rows) {
  const r = spawnSync(python, [...prefix, '-B', fileURLToPath(new URL('./sm2_boundary_reference.py', import.meta.url))],
    { encoding: 'utf8', timeout: 20000, input: JSON.stringify(rows) });
  if (r.error) throw r.error;
  assert.equal(r.status, 0, r.stderr);
  const actual = JSON.parse(r.stdout);
  assert.deepEqual(actual.map(v => v.id), rows.map(v => v.id));
  return actual;
}

const ref = runReference(cases);
const checked = [];
const lanes = new Map(cases.map(({ id }) => [id, new Set()]));
assert.equal(lanes.size, cases.length, 'duplicate SM2 case ID');
function equal(actual, expected, name) {
  assert.equal(actual, expected, name);
  checked.push(name);
}
function reject(call, error, name) {
  assert.throws(call, error, name);
  checked.push(name);
}
function roundTrip(id, lane, actual, expected) {
  const ran = lanes.get(id);
  assert(!ran.has(lane), `${id} duplicate ${lane}`);
  equal(actual, expected, `${id} ${lane}`);
  ran.add(lane);
}
equal(ref[0].wire, official, 'independent reference matches App A.2');
const productRows = cases.map((c, i) => {
  const a = ref[i], { id, mode } = c;
  const msg = buf(c.message), uid = buf(c.uid), d = big(c.d), k = big(c.k);
  const x = big(a.public.slice(0, 64)), y = big(a.public.slice(64));
  const isSign = mode === 'sign';
  const inverse = wire => isSign ? sm2Verify(msg, big(wire.slice(0, 64)), big(wire.slice(64)), x, y, uid)
    : hex(sm2Decrypt(buf(wire), d, mode));
  const expected = isSign ? true : c.message;
  roundTrip(id, 'reference→reference', a.self, expected);
  roundTrip(id, 'reference→product', inverse(a.wire), expected);
  const sig = isSign ? sm2Sign(msg, d, uid, null, null, k) : null;
  const product = isSign ? scalar(sig.r) + scalar(sig.s) : hex(sm2Encrypt(msg, x, y, k, mode).cipher);
  equal(product, a.wire, `${id} fixed vector bytes`);
  roundTrip(id, 'product→product', inverse(product), expected);
  return { ...c, product };
});
const inverse = runReference(productRows);
for (const [i, result] of inverse.entries()) {
  const c = cases[i];
  roundTrip(c.id, 'product→reference', result.product, c.mode === 'sign' ? true : c.message);
}
const required = new Set(['reference→reference', 'reference→product', 'product→reference', 'product→product']);
for (const [id, ran] of lanes) assert.deepEqual(ran, required, `${id} missing required path`);

const { Gx, Gy } = CURVE, msg = buf(sample), uid = buf(standardUid);
for (const d of [0n, n - 1n, n]) reject(() => sm2Sign(msg, d, uid, null, null, 1n), /签名私钥需在 \[1, n-2\]/, `sign rejects d=${d}`);
for (const k of [0n, n]) {
  reject(() => sm2Sign(msg, 1n, uid, null, null, k), /随机数 k/, `sign rejects k=${k}`);
  reject(() => sm2Encrypt(msg, Gx, Gy, k), /随机数 k/, `encrypt rejects k=${k}`);
}
reject(() => sm2Sign(msg, 1n, Buffer.from('甲'.repeat(2730) + 'AB'), null, null, 1n), /8191 字节/, 'sign rejects 8192-byte UTF-8 identity');
const good = ref[0].wire;
equal(sm2Verify(buf(cases[0].message), big(good.slice(0, 64)), big(good.slice(64)),
  big(ref[0].public.slice(0, 64)), big(ref[0].public.slice(64)), Buffer.from('other')), false, 'verify rejects different identity');
for (const format of ['c1c3c2', 'c1c2c3']) {
  const i = cases.findIndex(c => c.id === `${format}/d-min`);
  const cipher = buf(ref[i].wire);
  for (const d of [0n, n]) reject(() => sm2Decrypt(cipher, d, format), /私钥 需在 \[1, n-1\]/, `${format} rejects decrypt d=${d}`);
  const corrupt = Buffer.from(cipher);
  corrupt[format === 'c1c3c2' ? 65 : corrupt.length - 32] ^= 1;
  reject(() => sm2Decrypt(corrupt, 1n, format), /C3 校验失败/, `${format} rejects corrupted C3`);
}
console.log(JSON.stringify({ verdict: 'PASS', reference: 'gmssl 3.2.2 + hashlib SM3', cases: lanes.size,
  closures: [...lanes.values()].reduce((n, ran) => n + ran.size, 0), assertions: checked.length, checks: checked }));
