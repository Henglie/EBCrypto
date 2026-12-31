#!/usr/bin/env node
// Invocation-local host services, Worker isolation, fallback consent and cancellation.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
const baseline = process.argv.includes('--baseline');
const results = [];
async function test(name, run) {
  try { await run(); results.push({ name, verdict: 'PASS' }); }
  catch (error) { results.push({ name, verdict: 'FAIL', error: error.message }); }
}
const request = (code = 'return input.toUpperCase();') => ({ code, dir: 'encode', input: 'hello', params: {} });
const savedWorker = Object.getOwnPropertyDescriptor(globalThis, 'Worker');
const globals = ['__ebctfT', '__ebctfToast', 'confirm'];
const savedGlobals = globals.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]);
let sequence = 0;
const previousSource = baseline ? execFileSync('git', ['show', 'HEAD:src/core/customImplClient.js'], { encoding: 'utf8' }) : null;
const fresh = () => {
  if (!baseline) return import(`../../src/core/customImplClient.js?host-check=${++sequence}`);
  const source = previousSource.replace(/from "(\.\/[^"\n]+)"/g, (_match, specifier) => `from ${JSON.stringify(new URL('../../src/core/' + specifier.slice(2), import.meta.url).href)}`)
    .replace('new URL("./customImplWorker.js", import.meta.url)', `new URL(${JSON.stringify(new URL('../../src/core/customImplWorker.js', import.meta.url).href)})`);
  return import('data:text/javascript;base64,' + Buffer.from(source + `\n// instance ${++sequence}`).toString('base64'));
};
let client;
try {
  for (const key of globals) Object.defineProperty(globalThis, key, { configurable: true, get() { if (baseline && key === 'confirm') return undefined; throw new Error(`hidden host access: ${key}`); } });
  Object.defineProperty(globalThis, 'Worker', { configurable: true, writable: true, value: undefined });
  client = await fresh();
  await test('headless fallback returns plain warning without any UI globals', async () => {
    const result = await client.runCustomWithTimeout(request());
    assert.equal(result.ok, true); assert.equal(result.out, 'HELLO');
    assert.equal(result.sandbox, 'main'); assert.equal(result.degraded, true);
    assert.match(result.warning, /Main-thread fallback/);
  });
  await test('warning and localized asynchronous confirmation precede execution', async () => {
    const events = [];
    const result = await client.runCustomWithTimeout(request(), {
      translate: key => { assert.equal(key, 'ui.custom.mainThreadConfirm'); return 'Confirm local fallback'; },
      onWarning: warning => { assert.match(warning, /Worker/); events.push('warning'); },
      confirmMainThread: async message => { assert.equal(message, 'Confirm local fallback'); events.push('confirm'); return true; },
    });
    assert.deepEqual(events, ['warning', 'confirm']); assert.equal(result.out, 'HELLO');
  });
  await test('declining confirmation does not run user code', async () => {
    const result = await client.runCustomWithTimeout(request('throw new Error("must not run");'), { confirmMainThread: () => false });
    assert.equal(result.ok, false); assert.equal(result.cancelled, true); assert.equal(result.sandbox, 'main');
    assert(!result.error.includes('must not run'));
  });
  await test('rejected confirmation fails closed', async () => {
    const result = await client.runCustomWithTimeout(request('throw new Error("must not run");'), { confirmMainThread: async () => { throw Error('host unavailable'); } });
    assert.equal(result.cancelled, true);
  });
  await test('translation and notification failures preserve plain-text fallback', async () => {
    let prompt;
    const result = await client.runCustomWithTimeout(request(), { translate() { throw Error('no locale'); }, onWarning() { throw Error('no view'); }, confirmMainThread: text => { prompt = text; return true; } });
    assert.equal(result.out, 'HELLO'); assert.match(prompt, /无 Worker/); assert(result.warning);
  });
  await test('callbacks are snapshotted per invocation', async () => {
    const seen = [];
    const host = { confirmMainThread: async () => { seen.push('original'); return true; } };
    const pending = client.runCustomWithTimeout(request(), host);
    host.confirmMainThread = () => { throw Error('mutated callback used'); };
    assert.equal((await pending).out, 'HELLO'); assert.deepEqual(seen, ['original']);
  });
  await test('host callbacks are not exposed in user parameters', async () => {
    const result = await client.runCustomWithTimeout(request('return Object.keys(params).join(",");'), { translate: () => 'unused', onWarning() {}, confirmMainThread: () => true });
    assert.equal(result.out, '');
  });

  class FakeWorker {
    static instances = [];
    static behavior = 'result';
    listeners = new Map();
    terminated = false;
    constructor() { FakeWorker.instances.push(this); }
    addEventListener(type, fn) { const set = this.listeners.get(type) || new Set(); set.add(fn); this.listeners.set(type, set); }
    removeEventListener(type, fn) { this.listeners.get(type)?.delete(fn); }
    emit(type, data) { for (const fn of this.listeners.get(type) || []) fn(type === 'message' ? { data } : {}); }
    postMessage(message) {
      this.message = structuredClone(message);
      if (FakeWorker.behavior === 'delivery-error') throw Error('clone failure');
      if (FakeWorker.behavior === 'crash') queueMicrotask(() => this.emit('error'));
      if (FakeWorker.behavior === 'result') queueMicrotask(() => this.emit('message', { type: 'final', runId: message.runId, out: 'WORKER' }));
    }
    terminate() { this.terminated = true; }
  }
  globalThis.Worker = FakeWorker;
  client = await fresh();
  await test('Worker request remains cloneable and excludes host callbacks', async () => {
    let hostCalls = 0;
    const result = await client.runCustomWithTimeout(request(), { translate() { hostCalls++; }, onWarning() { hostCalls++; }, confirmMainThread() { hostCalls++; } });
    assert.equal(result.sandbox, 'worker'); assert.equal(result.out, 'WORKER'); assert.equal(hostCalls, 0);
    const message = FakeWorker.instances.at(-1).message;
    assert.deepEqual(Object.keys(message).sort(), ['code', 'dir', 'input', 'params', 'rawBytes', 'runId', 'type'].sort());
  });
  client.cancelCustomImpl();
  FakeWorker.behavior = 'crash'; client = await fresh();
  await test('Worker load failure uses the same explicit host callbacks', async () => {
    let confirmed = 0;
    const result = await client.runCustomWithTimeout(request(), { confirmMainThread: () => { confirmed++; return true; } });
    assert.equal(confirmed, 1); assert.equal(result.sandbox, 'main'); assert.equal(result.out, 'HELLO');
  });
  FakeWorker.behavior = 'delivery-error'; client = await fresh();
  await test('Worker delivery failure honors explicit cancellation', async () => {
    const result = await client.runCustomWithTimeout(request(), { confirmMainThread: () => false });
    assert.equal(result.cancelled, true); assert.equal(result.sandbox, 'main');
  });
  client.cancelCustomImpl();
  FakeWorker.behavior = 'pending'; client = await fresh();
  await test('timeout terminates Worker without replay or fallback consent', async () => {
    let calls = 0;
    const result = await client.runCustomWithTimeout({ ...request(), timeoutMs: 25 }, { confirmMainThread: () => { calls++; return true; } });
    assert.equal(result.timedOut, true); assert.equal(calls, 0); assert(FakeWorker.instances.at(-1).terminated);
  });
  client = await fresh();
  await test('cancel settles pending work without main-thread replay', async () => {
    const pending = client.runCustomWithTimeout(request(), { confirmMainThread() { throw Error('must not confirm'); } });
    assert.equal(client.cancelCustomImpl(), true);
    const result = await pending;
    assert.equal(result.cancelled, true); assert.equal(result.sandbox, 'worker'); assert(FakeWorker.instances.at(-1).terminated);
  });
  await test('execution client has no hidden UI-global dependencies', async () => {
    const source = previousSource || await readFile(new URL('../../src/core/customImplClient.js', import.meta.url), 'utf8');
    assert(!/__ebctf|\bwindow\b|\bdocument\b|globalThis\.confirm/.test(source));
  });
  await test('hardenWorkerScope locks full prototype chain, prevents delete escape, and blocks navigator.storage/locks', async () => {
    const { hardenWorkerScope } = await import('../../src/core/customImplWorker.js');
    class FakeWorkerGlobalScope {}
    Object.defineProperty(FakeWorkerGlobalScope.prototype, 'indexedDB', {
      configurable: true,
      enumerable: true,
      get() { return { open() { return 'LEAKED_IDB'; } }; },
    });
    Object.defineProperty(FakeWorkerGlobalScope.prototype, 'caches', {
      configurable: true,
      enumerable: true,
      get() { return { open() { return 'LEAKED_CACHES'; } }; },
    });
    Object.defineProperty(FakeWorkerGlobalScope.prototype, 'Worker', {
      configurable: true,
      writable: true,
      value: function LeakedWorker() {},
    });
    class FakeDedicatedWorkerGlobalScope extends FakeWorkerGlobalScope {}
    class FakeWorkerNavigator {}
    Object.defineProperty(FakeWorkerNavigator.prototype, 'storage', {
      configurable: true,
      enumerable: true,
      get() { return { getDirectory() { return 'LEAKED_OPFS'; } }; },
    });
    Object.defineProperty(FakeWorkerNavigator.prototype, 'locks', {
      configurable: true,
      enumerable: true,
      get() { return { request() { return 'LEAKED_LOCKS'; } }; },
    });
    const fakeSelf = new FakeDedicatedWorkerGlobalScope();
    fakeSelf.eval = function leakedEval() { return 'LEAKED_EVAL'; };
    fakeSelf.navigator = new FakeWorkerNavigator();
    Object.defineProperty(fakeSelf, 'BroadcastChannel', {
      value: function NonConfigurableBC() {},
      writable: false,
      configurable: false,
    });

    const { stripped, kept } = hardenWorkerScope(fakeSelf);
    for (const k of ['indexedDB', 'caches', 'Worker', 'eval', 'navigator.storage', 'navigator.locks']) {
      assert(stripped.includes(k), `Expected ${k} in stripped, got ${JSON.stringify(stripped)}`);
    }
    assert(kept.includes('BroadcastChannel'), 'Non-configurable property must be honestly reported in kept');

    // Attempt delete escape on instance and prototype chain (must fail in strict mode)
    assert.throws(() => { delete fakeSelf.indexedDB; }, TypeError);
    assert.throws(() => { delete FakeWorkerGlobalScope.prototype.indexedDB; }, TypeError);
    assert.throws(() => { delete fakeSelf.eval; }, TypeError);
    assert.throws(() => { delete fakeSelf.navigator.storage; }, TypeError);
    assert.throws(() => { delete FakeWorkerNavigator.prototype.storage; }, TypeError);

    assert.equal(fakeSelf.indexedDB, undefined);
    assert.equal(Object.getPrototypeOf(Object.getPrototypeOf(fakeSelf)).indexedDB, undefined);
    assert.equal(fakeSelf.caches, undefined);
    assert.equal(fakeSelf.Worker, undefined);
    assert.equal(fakeSelf.eval, undefined);
    assert.equal(fakeSelf.navigator.storage, undefined);
    assert.equal(fakeSelf.navigator.locks, undefined);
    assert.equal(Object.getPrototypeOf(fakeSelf.navigator).storage, undefined);
    assert.equal(Object.getPrototypeOf(fakeSelf.navigator).locks, undefined);
  });
} finally {
  client?.cancelCustomImpl();
  if (savedWorker) Object.defineProperty(globalThis, 'Worker', savedWorker); else delete globalThis.Worker;
  for (const [key, descriptor] of savedGlobals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key];
  }
}
const failed = results.filter(result => result.verdict === 'FAIL').length;
const report = { verdict: failed ? (baseline ? 'BASELINE_FAIL_REPRODUCED' : 'FAIL') : 'PASS', passed: results.length - failed, failed, results };
const out = process.argv.indexOf('--out');
if (out >= 0) await writeFile(process.argv[out + 1], JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (baseline ? !failed : failed) process.exitCode = 1;
