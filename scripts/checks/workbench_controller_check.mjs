import assert from 'node:assert/strict';
import { createWorkbenchController, createExecutionPreference, automaticExecutionPolicy, WORKBENCH_EXECUTION } from '../../src/engine/workbenchController.js';
import { createMemoryPlatformAdapter } from '../../src/engine/platformAdapter.js';

const results = [];
async function check(name, fn) { await fn(); results.push(name); }
function fixture(overrides = {}) {
  let time = 0, next = 0, runs = 0, invalidations = 0, current = true;
  const jobs = new Map();
  const context = { operation: { id: 'text-tool', hasInput: true }, inputUnits: 5 };
  const clock = {
    now: () => time,
    setTimeout: (fn, delay) => { const id = ++next; jobs.set(id, { fn, at: time + delay }); return id; },
    clearTimeout: id => jobs.delete(id),
  };
  const ctrl = createWorkbenchController({
    clock, getContext: () => context, isCurrent: () => current,
    invalidate: () => { invalidations++; }, run: () => { runs++; }, ...overrides,
  });
  return {
    ctrl, context, jobs, get runs() { return runs; }, get invalidations() { return invalidations; },
    detach: () => { current = false; }, elapse: ms => { time += ms; },
    async tick(ms) {
      time += ms;
      for (const [id, job] of [...jobs]) if (job.at <= time) { jobs.delete(id); await job.fn(); }
    },
  };
}

await check('150ms trailing debounce executes latest edit once', async () => {
  const f = fixture(); f.ctrl.changed(); await f.tick(100); f.ctrl.changed();
  await f.tick(149); assert.equal(f.runs, 0); await f.tick(1); assert.equal(f.runs, 1);
  assert.equal(f.invalidations, 2); assert.equal(f.ctrl.getState().status, 'idle');
});
await check('composition cancels pending work and commits once', async () => {
  const f = fixture(); f.ctrl.changed(); f.ctrl.compositionStart(); f.ctrl.changed();
  await f.tick(500); assert.equal(f.runs, 0); assert.equal(f.ctrl.getState().status, 'composing');
  f.ctrl.compositionEnd(); await f.tick(150); assert.equal(f.runs, 1);
});
await check('manual flush cancels queued auto execution', async () => {
  const f = fixture(); f.ctrl.changed(); f.ctrl.flush(); await f.tick(200);
  assert.equal(f.runs, 0); assert.equal(f.ctrl.getState().status, 'idle');
});
await check('cancel/dispose/route loss suppress callbacks', async () => {
  for (const action of ['cancel', 'dispose', 'detach']) {
    const f = fixture(); f.ctrl.changed(); action === 'detach' ? f.detach() : f.ctrl[action]();
    await f.tick(200); assert.equal(f.runs, 0);
  }
});
await check('already queued obsolete timer cannot fire against a new revision', async () => {
  const f = fixture(); f.ctrl.changed(); const old = [...f.jobs.values()][0].fn;
  f.ctrl.changed(); await old(); assert.equal(f.runs, 0);
  await f.tick(150); assert.equal(f.runs, 1);
});
await check('all declaration/manual/network guards forbid automatic work', () => {
  const base = { operation: { hasInput: true }, inputUnits: 0 };
  for (const field of ['referenceOnly', 'requiresBridge', 'explicitRun', 'lazyRun', 'requiresWorker', 'usesRandom', 'slow']) {
    assert.equal(automaticExecutionPolicy({ ...base, operation: { ...base.operation, [field]: true } }).allowed, false, field);
  }
  for (const op of [{ autoRun: false }, { hasInput: false }, { scope: 'local-python' }]) {
    assert.equal(automaticExecutionPolicy({ ...base, operation: op }).allowed, false);
  }
  for (const extra of [{ automatic: false }, { requiresConsent: true }, { customImplementation: true }, { slow: true }]) {
    assert.equal(automaticExecutionPolicy({ ...base, ...extra }).allowed, false);
  }
  assert.equal(automaticExecutionPolicy({ ...base, inputUnits: WORKBENCH_EXECUTION.maxInputUnits }).allowed, true);
  for (const inputUnits of [-1, NaN, Infinity, 1.5, WORKBENCH_EXECUTION.maxInputUnits + 1]) {
    assert.equal(automaticExecutionPolicy({ ...base, inputUnits }).allowed, false);
  }
});
await check('policy is rechecked immediately before run', async () => {
  const f = fixture(); f.ctrl.changed(); f.context.operation.autoRun = false;
  await f.tick(150); assert.equal(f.runs, 0); assert.equal(f.ctrl.getState().reason, 'explicit-operation');
});
await check('measured slow work stops subsequent automatic runs', async () => {
  let count = 0;
  const f = fixture({ run: () => { count++; f.elapse(101); } });
  f.ctrl.changed(); await f.tick(150); assert.equal(f.ctrl.getState().reason, 'slow-operation');
  f.ctrl.changed(); await f.tick(150); assert.equal(count, 1);
});
await check('late async completion cannot reset newer state', async () => {
  let finish;
  const f = fixture({ run: () => new Promise(resolve => { finish = resolve; }) });
  f.ctrl.changed(); const running = f.tick(150); await Promise.resolve();
  f.ctrl.setAutomatic(false); finish(); await running;
  assert.equal(f.ctrl.getState().reason, 'manual-mode');
});
await check('async execution error is observable', async () => {
  let error;
  const f = fixture({ run: async () => { throw new Error('fixture-error'); }, onError: e => { error = e; } });
  f.ctrl.changed(); await f.tick(150); assert.equal(error.message, 'fixture-error');
  assert.equal(f.ctrl.getState().status, 'error');
});
await check('preference persists boolean only through PlatformAdapter', async () => {
  const platform = createMemoryPlatformAdapter();
  const pref = createExecutionPreference(platform); await pref.ready;
  assert.equal(pref.get(), true); await pref.set(false);
  assert.equal(await platform.storage.read('preferences', 'workbench.autoRun'), false);
  const second = createExecutionPreference(platform); await second.ready; assert.equal(second.get(), false);
  assert.throws(() => pref.set('false'), TypeError);
});
await check('late preference restore cannot overwrite user choice', async () => {
  let resolve;
  const writes = [];
  const pref = createExecutionPreference({ storage: { read: () => new Promise(r => { resolve = r; }), write: async (...args) => writes.push(args) } });
  await Promise.resolve(); await pref.set(false); resolve(true); await pref.ready;
  assert.equal(pref.get(), false); assert.deepEqual(writes, [['preferences', 'workbench.autoRun', false]]);
});
await check('preference write failures reach caller error callback', async () => {
  let failure;
  const pref = createExecutionPreference({ storage: { read: async () => null, write: async () => { throw new Error('quota'); } } }, { onError: e => { failure = e; } });
  await pref.ready; await pref.set(false); assert.equal(failure.message, 'quota');
});

console.log(JSON.stringify({ verdict: 'PASS', checks: results.length, results }));
