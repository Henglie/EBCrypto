// Execute the calculation entry with visual imports forbidden, then check the
// actual dependency graph of the reusable motion/controls entry points.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
const loaded = new Set();
let layer = 'core';
const hook = registerHooks({ resolve(specifier, context, next) {
  const result = next(specifier, context);
  const path = new URL(result.url).pathname;
  if (layer === 'core') assert(!/\/src\/(ui|nodeview|i18n)\/|\/public\/fonts\//.test(path), `Calculation imports a visual dependency: ${path}`);
  if (layer === 'components') assert(!/\/src\/(core|i18n|nodeview)\/|\/public\//.test(path), `Generic component imports application data: ${path}`);
  loaded.add(result.url); return result;
} });
try {
  await import('../src/core/registerAll.js');
  const { OPS, getOp, defaultParams } = await import('../src/core/registry.js');
  assert(OPS.length > 0);
  const base = getOp('base64');
  assert.equal(await base.decode('SGVsbG8=', defaultParams(base)), 'Hello');
  const coreModules = loaded.size;
  layer = 'components'; loaded.clear();
  for (const name of ['navigationMotion', 'expressiveMotion', 'sharedControls', 'familyOverflow', 'modalLifecycle', 'anchoredMenu', 'controlFeedback', 'clipboard', 'parameterField']) await import(`../src/ui/${name}.js`);
  console.log(JSON.stringify({ verdict: 'PASS', registeredOperations: OPS.length, coreModules, componentModules: loaded.size,
    scope: 'Actual import boundaries and Base64 execution without DOM/fonts; not all operation runtime paths or a complete standalone UI distribution' }));
} finally { hook.deregister(); }
