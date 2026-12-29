#!/usr/bin/env node
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createPacketDispatch } from '../../src/core/packetDispatch.js';
import * as parser from '../../src/core/pcapParse.js';
import { decodePcap } from '../../src/core/pcapDeep.js';

const results = [];
async function test(name, run) {
  try { await run(); results.push({ name, verdict: 'PASS' }); }
  catch (error) { results.push({ name, verdict: 'FAIL', error: error.message }); }
}
const hex = text => Uint8Array.from(Buffer.from(text.replaceAll(' ', ''), 'hex'));
const concat = (...chunks) => new Uint8Array(Buffer.concat(chunks.map(chunk => Buffer.from(chunk))));
const text = value => new TextEncoder().encode(value);
function ipv4(payload, protocol = 6) {
  const h = hex('4500 0000 1234 0000 4006 0000 c0000201 c6336402');
  new DataView(h.buffer).setUint16(2, h.length + payload.length); h[9] = protocol;
  return concat(h, payload);
}
function tcp(payload, port = 80) {
  const h = hex('c0010050 00000001 00000000 50182000 00000000');
  new DataView(h.buffer).setUint16(2, port);
  return concat(h, payload);
}
function udp(payload, port = 53) {
  const h = hex('c0010035 00000000');
  const view = new DataView(h.buffer); view.setUint16(2, port); view.setUint16(4, h.length + payload.length);
  return concat(h, payload);
}
const eth = payload => concat(hex('00112233445566778899aabb0800'), payload);
const dns = hex('123401000001000000000000076578616d706c6503636f6d0000010001');
const frames = [
  { label: 'ethernet HTTP', linkType: 1, raw: eth(ipv4(tcp(text('GET /hello HTTP/1.1\r\nHost: example.com\r\n\r\n')))) },
  { label: 'raw DNS', linkType: 228, raw: ipv4(udp(dns), 17) },
  { label: 'raw ICMP', linkType: 12, raw: ipv4(hex('080000001234000168656c6c6f'), 1) },
  { label: 'nonstandard port HTTP', linkType: 101, raw: ipv4(tcp(text('GET /x HTTP/1.0\r\n\r\n'), 4321)) },
  { label: 'unknown link', linkType: 999, raw: hex('010203') },
  { label: 'short Ethernet', linkType: 1, raw: hex('010203') },
  { label: 'unknown IP protocol', linkType: 228, raw: ipv4(hex('010203'), 253) },
  { label: 'invalid DNS remains raw', linkType: 228, raw: ipv4(udp(hex('010203')), 17) },
  { label: 'DNS-port HTTP fallback', linkType: 228, raw: ipv4(udp(text('GET /dns-port HTTP/1.0\r\n\r\n')), 17) },
  { label: 'Linux SLL HTTP', linkType: 113, raw: concat(hex('00000001000666778899aabb00000800'), ipv4(tcp(text('GET /sll HTTP/1.0\r\n\r\n')))) },
  { label: 'loopback HTTP', linkType: 0, raw: concat(hex('02000000'), ipv4(tcp(text('GET /loop HTTP/1.0\r\n\r\n')))) },
  { label: 'VLAN HTTP', linkType: 1, raw: concat(hex('00112233445566778899aabb810000010800'), ipv4(tcp(text('GET /vlan HTTP/1.0\r\n\r\n')))) },
  { label: 'raw IPv6 UDP', linkType: 229, raw: concat(hex('600000000025114020010db800000000000000000000000120010db8000000000000000000000002'), udp(dns)) },
];
const packet = raw => ({ index: 0, ts_sec: 1, ts_usec: 2, incl_len: raw.length, orig_len: raw.length, raw });
function pcap(raw, linkType, le = true, nano = false) {
  const head = new Uint8Array(40), v = new DataView(head.buffer);
  v.setUint32(0, nano ? 0xa1b23c4d : 0xa1b2c3d4, le);
  // The legacy parser uses its own historic nanosecond magic; preserve it in differential fixtures.
  if (nano) v.setUint32(0, 0xa1b2cd34, le);
  v.setUint16(4, 2, le); v.setUint16(6, 4, le); v.setUint32(16, 65535, le); v.setUint32(20, linkType, le);
  v.setUint32(24, 1, le); v.setUint32(28, 2, le); v.setUint32(32, raw.length, le); v.setUint32(36, raw.length, le);
  return concat(head, raw);
}
function pcapng(raw, linkType, le) {
  const paddedLength = Math.ceil(raw.length / 4) * 4;
  const bytes = new Uint8Array(28 + 20 + 32 + paddedLength), view = new DataView(bytes.buffer);
  const u16 = (offset, value) => view.setUint16(offset, value, le);
  const u32 = (offset, value) => view.setUint32(offset, value, le);
  u32(0, 0x0a0d0d0a); u32(4, 28); u32(8, 0x1a2b3c4d); u16(12, 1); u16(14, 0);
  u32(16, 0xffffffff); u32(20, 0xffffffff); u32(24, 28);
  u32(28, 1); u32(32, 20); u16(36, linkType); u32(40, 65535); u32(44, 20);
  u32(48, 6); u32(52, 32 + paddedLength); u32(56, 0); u32(60, 0); u32(64, 1000002);
  u32(68, raw.length); u32(72, raw.length); bytes.set(raw, 76); u32(76 + paddedLength, 32 + paddedLength);
  return bytes;
}
let legacySource = execFileSync('git', ['show', 'HEAD:src/core/pcapParse.js'], { encoding: 'utf8', maxBuffer: 1024 * 1024 });
legacySource = legacySource.replace('import { register } from "./registry.js";', 'const register = () => {};');
const legacy = await import('data:text/javascript;base64,' + Buffer.from(legacySource).toString('base64'));
await test('independent fixed HTTP fields and original payload bytes', () => {
  const result = parser.dissectPacket(packet(frames[0].raw), 1);
  assert.equal(result.layers.l2.srcMac, '66:77:88:99:aa:bb');
  assert.equal(result.layers.l3.src, '192.0.2.1'); assert.equal(result.layers.l3.dst, '198.51.100.2');
  assert.equal(result.layers.l4.dstPort, 80); assert.equal(result.layers.l7.method, 'GET'); assert.equal(result.layers.l7.url, '/hello');
  assert.deepEqual(result.payload, text('GET /hello HTTP/1.1\r\nHost: example.com\r\n\r\n'));
});
await test('independent fixed DNS question', () => {
  const result = parser.dissectPacket(packet(frames[1].raw), 228);
  assert.equal(result.layers.l7.proto, 'DNS'); assert.equal(result.layers.l7.questions[0].name, 'example.com');
});
for (const fixture of frames) {
  await test(`legacy packet equality: ${fixture.label}`, () => assert.deepEqual(parser.dissectPacket(packet(fixture.raw), fixture.linkType), legacy.dissectPacket(packet(fixture.raw), fixture.linkType)));
  for (const le of [true, false]) {
    const bytes = pcap(fixture.raw, fixture.linkType, le);
    await test(`legacy container/report equality: ${fixture.label}/${le ? 'LE' : 'BE'}`, () => {
      assert.deepEqual(parser.parseContainer(bytes), legacy.parseContainer(bytes));
      for (const detail of ['summary', 'full']) assert.equal(parser.pcapParseRun('', { rawBytes: bytes, detail }), legacy.pcapParseRun('', { rawBytes: bytes, detail }));
    });
    await test(`legacy pcapng equality: ${fixture.label}/${le ? 'LE' : 'BE'}`, () => {
      const ng = pcapng(fixture.raw, fixture.linkType, le);
      assert.deepEqual(parser.parseContainer(ng), legacy.parseContainer(ng));
      assert.equal(parser.pcapParseRun('', { rawBytes: ng, detail: 'full' }), legacy.pcapParseRun('', { rawBytes: ng, detail: 'full' }));
    });
  }
}
await test('bounded truncation matrix retains legacy layer results', () => {
  for (const fixture of frames.slice(0, 4)) for (let end = 0; end <= fixture.raw.length; end++) {
    const pkt = packet(fixture.raw.subarray(0, end));
    const outcome = fn => { try { return { ok: true, value: fn(pkt, fixture.linkType) }; } catch (error) { return { ok: false, error: error.message }; } };
    assert.deepEqual(outcome(parser.dissectPacket), outcome(legacy.dissectPacket), fixture.label + '/' + end);
  }
});
await test('deep parser consumes the same declared packet dispatch', () => {
  const bytes = pcap(frames[0].raw, 1);
  const result = decodePcap('', 'auto', { rawBytes: bytes });
  assert(!result.error); assert.equal(result.dissected[0].layers.l7.url, '/hello');
});
const entry = { id: 'private.example', stage: 'transport', keys: [253], authority: 'RFC 4727 experimental protocol number', decode: bytes => ({ ok: true, type: 'Experimental', payload: bytes }) };
await test('private decoder extends a protocol without changing defaults', () => {
  const dispatch = createPacketDispatch([...parser.PACKET_DECODERS, entry]);
  const raw = ipv4(hex('010203'), 253), pkt = packet(raw);
  assert.equal(parser.dissectPacket(pkt, 228, dispatch).layers.l4.type, 'Experimental');
  assert.equal(parser.dissectPacket(pkt, 228).layers.l4, undefined);
  assert.deepEqual(parser.dissectPacket(pkt, 228, dispatch).payload, hex('010203'));
});
await test('private container magic can be added without modifying detector', () => {
  const dispatch = createPacketDispatch([...parser.PACKET_DECODERS, { id: 'private.container', stage: 'container', authority: 'Private fixture format, not a public protocol', matches: bytes => bytes[0] === 0x42, decode: () => ({ format: 'private-fixture', packets: [] }) }]);
  assert.equal(parser.parseContainer(hex('42000000'), dispatch).format, 'private-fixture');
  assert.throws(() => parser.parseContainer(hex('42000000')), /无法识别/);
});
await test('ordered probes continue on rejected parse and stop at first success', () => {
  const calls = [];
  const dispatch = createPacketDispatch(['a', 'b', 'c'].map((id, index) => ({ id, stage: 'application', authority: 'test fixture', matches: () => true, decode: () => { calls.push(id); return index === 0 ? { ok: false } : { ok: true, id }; } })));
  assert.equal(dispatch.probe('application', new Uint8Array()).id, 'b'); assert.deepEqual(calls, ['a', 'b']);
});
await test('declaration mutation cannot alter a compiled private instance', () => {
  const local = { ...entry, keys: [253] }, dispatch = createPacketDispatch([local]);
  local.keys[0] = 254; local.decode = () => null;
  assert.equal(dispatch.decode('transport', 253, hex('01')).type, 'Experimental');
  assert.equal(dispatch.decode('transport', 254, hex('01')), null);
  assert.throws(() => dispatch.catalog.push({}), TypeError);
  assert.throws(() => dispatch.catalog[0].keys.push(254), TypeError);
});
await test('bad stage/id/source/keys/callbacks and overlapping keys are rejected', () => {
  for (const invalid of [null, {}, { ...entry, id: 'Bad ID' }, { ...entry, stage: 'unknown' }, { ...entry, authority: '' }, { ...entry, decode: null }, { ...entry, keys: [] }, { ...entry, keys: 253 }, { ...entry, keys: [-1] }, { ...entry, keys: [NaN] }, { ...entry, keys: [1, 1] }, { ...entry, keys: null }]) assert.throws(() => createPacketDispatch([invalid]), TypeError);
  assert.throws(() => createPacketDispatch([entry, entry]), TypeError);
  assert.throws(() => createPacketDispatch([entry, { ...entry, id: 'other' }]), TypeError);
  assert.throws(() => createPacketDispatch(new Array(257).fill(entry)), TypeError);
  assert.throws(() => parser.DEFAULT_PACKET_DISPATCH.decode('bad', 1, new Uint8Array()), TypeError);
});
const report = { verdict: results.every(result => result.verdict === 'PASS') ? 'PASS' : 'FAIL', passed: results.filter(result => result.verdict === 'PASS').length, decoders: parser.DEFAULT_PACKET_DISPATCH.catalog.length, results };
const out = process.argv.indexOf('--out');
if (out >= 0) await writeFile(process.argv[out + 1], JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (report.verdict !== 'PASS') process.exitCode = 1;
