// Enforce the 3+1 strict architectural decoupling boundaries:
// 1. core       — Pure calculation kernel (zero UI / UI-kit / minimal / nodeview / i18n / engine / fonts)
// 2. engine     — Headless service facade (zero UI / UI-kit / minimal / nodeview / fonts)
// 3. ui-kit     — Standalone reusable UI primitives & motion kit (zero core / engine / i18n / nodeview / public)
// +1 ui-minimal — Pure native browser controls shell (imports EXCLUSIVELY ../engine/, zero UI / UI-kit / fonts)
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';

const EXPECTED_UI_KIT_EXPORTS = {
  // Analytical spring core
  HLSpring: 'object',
  // Motion speed preferences
  getMotionSpeed: 'function',
  setMotionSpeed: 'function',
  initMotionPreferences: 'function',
  // Expressive surface, disclosure & press motion
  MOTION: 'object',
  motionAllowed: 'function',
  initExpressiveMotion: 'function',
  finishExpressiveMotion: 'function',
  enterSurface: 'function',
  exitSurface: 'function',
  animateFeedback: 'function',
  disclosureTravel: 'function',
  setDisclosure: 'function',
  setDetailsExpanded: 'function',
  // Navigation & page transitions
  resizeNavigation: 'function',
  setNavigationExpanded: 'function',
  createPageTransition: 'function',
  // Shared semantic controls
  initSharedControls: 'function',
  syncRange: 'function',
  syncSegmentedControl: 'function',
  createNumberStepper: 'function',
  // Modal lifecycle
  attachModalLifecycle: 'function',
  closeModalSurface: 'function',
  releaseAllModals: 'function',
  // Anchored popup menu
  attachAnchoredMenu: 'function',
  // Control async feedback & toast
  showToast: 'function',
  runControlAction: 'function',
  // Responsive segmented overflow
  attachFamilyOverflow: 'function',
  // Resilient clipboard write
  writeClipboardText: 'function',
  // Parameter field accessories
  attachParameterField: 'function',
  cleanParamWhitespace: 'function',
  measureParamValueSize: 'function',
};

function stripComments(source) {
  return source.replace(
    /\/\*[\s\S]*?\*\/|\/\/[^\r\n]*|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g,
    (match) => (match.startsWith('/*') || match.startsWith('//') ? ' ' : match),
  );
}

function extractModuleSpecifiers(source) {
  const code = stripComments(source);
  const specifiers = [];
  const staticImportRe = /(?:^|[;\r\n])\s*import\s+(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/g;
  const reExportRe = /(?:^|[;\r\n])\s*export\s+(?:\*(?:\s+as\s+\w+)?|\{[\s\S]*?\})\s+from\s+['"]([^'"]+)['"]/g;
  const dynamicImportRe = /\bimport\s*\(([^)]*)\)/g;

  for (const re of [staticImportRe, reExportRe]) {
    let m;
    while ((m = re.exec(code)) !== null) specifiers.push(m[1]);
  }
  let dm;
  while ((dm = dynamicImportRe.exec(code)) !== null) {
    const arg = dm[1].trim();
    const lit = arg.match(/^['"]([^'"]+)['"]$/);
    assert(lit, `Dynamic import with non-literal specifier forbidden in minimal UI: import(${arg})`);
    specifiers.push(lit[1]);
  }
  return specifiers;
}

const loaded = new Set();
let layer = 'core';
const hook = registerHooks({
  resolve(specifier, context, next) {
    const result = next(specifier, context);
    const path = new URL(result.url).pathname;
    if (layer === 'core') {
      assert(
        !/\/src\/(ui|ui-kit|ui-minimal|nodeview|i18n|engine)\/|\/public\/fonts\//.test(path),
        `Calculation imports a disallowed dependency: ${path}`,
      );
    }
    if (layer === 'engine') {
      const isHeadlessNodeview = /\/src\/nodeview\/(core\/|flowBridge\.js$|workspaceStore\.js$|workerClient\.js$)/.test(path);
      assert(
        !(/\/src\/(ui|ui-kit|ui-minimal)\/|\/public\/fonts\//.test(path) || (/\/src\/nodeview\//.test(path) && !isHeadlessNodeview)),
        `Headless engine imports a UI or font dependency: ${path}`,
      );
    }
    if (layer === 'ui-kit') {
      assert(
        !/\/src\/(core|engine|i18n|nodeview|ui-minimal)\/|\/public\//.test(path),
        `Standalone ui-kit imports application data or public asset: ${path}`,
      );
    }
    loaded.add(result.url);
    return result;
  },
});

try {
  // 1. Pure calculation kernel
  await import('../../src/core/registerAll.js');
  const { OPS, getOp, defaultParams } = await import('../../src/core/registry.js');
  assert(OPS.length > 0);
  const base = getOp('base64');
  assert.equal(await base.decode('SGVsbG8=', defaultParams(base)), 'Hello');
  const coreModules = loaded.size;

  // 2. Headless engine facade + executable UI adapter contract & platform adapters
  layer = 'engine';
  loaded.clear();
  const engineMod = await import('../../src/engine/index.js');
  const { createToolboxEngine } = engineMod;
  for (const sym of [
    'CONTRACT_VERSION',
    'UI_ERROR_CODES',
    'TIER_A_ROLES',
    'TIER_B_ROLES',
    'TIER_C_ROLES',
    'DESIGN_TOKEN_ROLES',
    'validateExtensionKey',
    'sanitizeExtensions',
    'validatePlatformAdapter',
    'validateUiRendererAdapter',
    'validateBootAppearance',
    'renderUnifiedBootSkeleton',
    'createBootMetrics',
    'createMemoryPlatformAdapter',
    'createBrowserPlatformAdapter',
  ]) {
    assert(sym in engineMod, `src/engine/index.js missing contract/adapter export: ${sym}`);
  }
  const engine = createToolboxEngine();
  const res = await engine.executeOp('base64', { dir: 'decode', input: 'SGVsbG8=' });
  assert.equal(res.ok, true);
  assert.equal(res.text, 'Hello');
  // Finish the engine's deferred import before switching the resolver boundary.
  await engineMod.edu.ready();
  const engineModules = loaded.size;

  // 3. Standalone UI primitives & motion kit
  layer = 'ui-kit';
  loaded.clear();
  const uiKit = await import('../../src/ui-kit/index.js');
  for (const [symbol, expectedType] of Object.entries(EXPECTED_UI_KIT_EXPORTS)) {
    assert.equal(
      typeof uiKit[symbol],
      expectedType,
      `ui-kit export "${symbol}" must be a defined ${expectedType}`,
    );
  }
  for (const springKey of ['to', 'set', 'getState', 'setVelocity', 'impulse', 'stop', 'isRunning', 'onIdle', 'presets']) {
    assert(springKey in uiKit.HLSpring, `ui-kit HLSpring missing "${springKey}"`);
  }
  const uiKitModules = loaded.size;

  // Verify standalone ui-kit tokens stylesheet (frozen DESIGN.md concentric radii + 4px rhythm + focus bg + nonlinear easing, zero fonts)
  const uiKitTokens = await readFile(new URL('../../src/ui-kit/tokens.css', import.meta.url), 'utf8');
  for (const token of [
    '--r-xs: 4px',
    '--r-sm: 6px',
    '--r-md: 8px',
    '--r-lg: 12px',
    '--r-xl: 16px',
    '--r-full: 9999px',
    '--gap-micro: 4px',
    '--gap-control: 8px',
    '--gap-group: 16px',
    '--gap-section: 24px',
    '--pad-card: 20px',
    '--field-focus-bg: #f5f1ec',
    '--field-focus-bg: #2e2a28',
    'cubic-bezier(.22, 1, .36, 1)',
  ]) {
    assert(uiKitTokens.includes(token), `src/ui-kit/tokens.css missing required DESIGN.md token: ${token}`);
  }
  assert(!/@font-face|public\/fonts|Cheonhyeong/i.test(uiKitTokens), 'src/ui-kit/tokens.css must have zero font-file dependencies');

  // +1. Ultra-minimal native browser controls shell (recursive: ONLY intra-ui-minimal or ../engine/)
  async function listFilesRecursive(dirUrl) {
    const out = [];
    for (const entry of await readdir(dirUrl, { withFileTypes: true })) {
      const child = new URL(entry.isDirectory() ? entry.name + '/' : entry.name, dirUrl);
      if (entry.isDirectory()) out.push(...await listFilesRecursive(child));
      else out.push(child);
    }
    return out;
  }
  const minimalRoot = new URL('../../src/ui-minimal/', import.meta.url);
  const minimalFiles = await listFilesRecursive(minimalRoot);
  const minimalJsFiles = minimalFiles.filter((u) => u.pathname.endsWith('.js'));
  const minimalCssFiles = minimalFiles.filter((u) => u.pathname.endsWith('.css'));
  assert(minimalJsFiles.length > 0, 'src/ui-minimal/ must contain at least app.js');
  const minimalImports = [];
  let hasEngineImport = false;
  for (const jsUrl of minimalJsFiles) {
    const src = await readFile(jsUrl, 'utf8');
    assert(
      !/ebctf_recent_ops/i.test(src),
      `${jsUrl.pathname} violates agent.md §7.1 no-history redline (found ebctf_recent_ops)`,
    );
    const specs = extractModuleSpecifiers(src);
    for (const spec of specs) {
      assert(
        spec.startsWith('./') || spec.startsWith('../'),
        `${jsUrl.pathname} may only use relative imports, found: ${spec}`,
      );
      const resolved = new URL(spec, jsUrl).pathname;
      const inMinimal = resolved.startsWith(minimalRoot.pathname);
      const inEngine = resolved.startsWith(new URL('../../src/engine/', import.meta.url).pathname);
      assert(
        inMinimal || inEngine,
        `${jsUrl.pathname} may import ONLY intra-ui-minimal or src/engine/, found: ${spec} -> ${resolved}`,
      );
      if (inEngine) hasEngineImport = true;
      minimalImports.push(spec);
    }
  }
  assert(hasEngineImport, 'src/ui-minimal/** must import from src/engine/');
  const minimalHtml = await readFile(new URL('../../minimal.html', import.meta.url), 'utf8');
  let minimalStyleBundle = minimalHtml;
  for (const cssUrl of minimalCssFiles) {
    minimalStyleBundle += '\n' + await readFile(cssUrl, 'utf8');
  }
  assert(
    !/src\/ui\/|src\/ui-kit\/|public\/fonts|@font-face|Cheonhyeong/i.test(minimalStyleBundle),
    'minimal.html and src/ui-minimal/**/*.css must have zero UI/ui-kit/font dependencies',
  );

  // Guard: forbid browser-native <input type="number"> spinners in main UI (use createNumberStepper)
  const nativeNumberViolations = [];
  const mainUiDirs = [new URL('../../src/ui/', import.meta.url), new URL('../../src/nodeview/ui/', import.meta.url)];
  const mainUiFiles = [new URL('../../src/main.js', import.meta.url)];
  for (const dirUrl of mainUiDirs) {
    for (const entry of await readdir(dirUrl, { withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith('.js')) mainUiFiles.push(new URL(entry.name, dirUrl));
    }
  }
  const rawNumberInputRe = /el\(\s*['"]input['"][^)]*?\btype\s*:\s*['"]number['"]|(?:input|inp|field|ctrl|num|timeout|index|score)\w*\.type\s*=\s*['"]number['"]|setAttribute\(\s*['"]type['"]\s*,\s*['"]number['"]\s*\)|<input\b[^>]*\btype\s*=\s*['"]number['"]/gi;
  for (const fileUrl of mainUiFiles) {
    const src = stripComments(await readFile(fileUrl, 'utf8'));
    const m = src.match(rawNumberInputRe);
    if (m) nativeNumberViolations.push(`${fileUrl.pathname}: ${m[0]}`);
  }
  assert.deepEqual(
    nativeNumberViolations,
    [],
    `Main UI must use createNumberStepper instead of native <input type="number">: ${nativeNumberViolations.join('; ')}`,
  );

  // Guard: zero hidden UI globals in migrated core modules, engine, UI, and plugins (MT875).
  const zeroGlobalTargets = [
    '../../src/core/customImplClient.js',
    '../../src/core/opRunClient.js',
    '../../src/core/registry.js',
    '../../src/core/limitGuard.js',
    '../../src/core/imageOps.js',
    '../../src/core/imageAnalysis.js',
    '../../src/core/imageToolbox.js',
    '../../src/core/qrscan.js',
    '../../src/core/qrscanSample.js',
    '../../src/engine/toolboxEngine.js',
    '../../src/engine/uiAdapterContract.js',
    '../../src/engine/platformAdapter.js',
    '../../src/engine/uiServices.js',
    '../../src/plugin/pluginContext.js',
  ];
  const hiddenGlobalRe = /__ebctfT|__ebctfToast|__ebctfLimitParams|window\.__ebctf|globalThis\.__ebctf|globalThis\.confirm/;
  for (const rel of zeroGlobalTargets) {
    const src = stripComments(await readFile(new URL(rel, import.meta.url), 'utf8'));
    assert(!hiddenGlobalRe.test(src), `${rel} must not contain hidden UI-global references`);
  }
  const customClientSource = stripComments(await readFile(new URL('../../src/core/customImplClient.js', import.meta.url), 'utf8'));
  assert(!/__ebctf|\bwindow\b|\bdocument\b|globalThis\.confirm/.test(customClientSource),
    'Custom execution client must not discover UI services through browser/global hooks');

  // Guard (MT875): src/main.js and src/ui/**/*.js must import ZERO modules directly from src/core/
  // and must define/read ZERO window.__ebctf* / globalThis.__ebctf* global hooks.
  const coreRootPath = new URL('../../src/core/', import.meta.url).pathname;
  const uiLayerFiles = [
    new URL('../../src/main.js', import.meta.url),
    ...(await listFilesRecursive(new URL('../../src/ui/', import.meta.url))).filter((u) => u.pathname.endsWith('.js')),
  ];
  const directCoreViolations = [];
  const globalHookViolations = [];
  for (const fileUrl of uiLayerFiles) {
    const raw = await readFile(fileUrl, 'utf8');
    const code = stripComments(raw);
    if (/window\.__ebctf|globalThis\.__ebctf/.test(code)) {
      globalHookViolations.push(fileUrl.pathname);
    }
    const specRe = /(?:from\s+|import\s*\(\s*)['"]([^'"]+)['"]/g;
    let sm;
    while ((sm = specRe.exec(code)) !== null) {
      const spec = sm[1];
      if (!spec.startsWith('./') && !spec.startsWith('../')) continue;
      const resolved = new URL(spec, fileUrl).pathname;
      if (resolved.startsWith(coreRootPath)) {
        directCoreViolations.push(`${fileUrl.pathname} -> ${spec}`);
      }
    }
  }
  assert.deepEqual(
    directCoreViolations,
    [],
    `UI layer must consume src/engine/ instead of direct src/core/ imports: ${directCoreViolations.join('; ')}`,
  );
  assert.deepEqual(
    globalHookViolations,
    [],
    `UI layer must use src/engine/uiServices.js instead of window.__ebctf* hooks: ${globalHookViolations.join('; ')}`,
  );

  // Verify MT875 14-route headless controllers are exported from src/engine/index.js
  assert.equal(typeof engineMod.createAppControllers, 'function', 'src/engine/index.js must export createAppControllers');
  assert.equal(typeof engineMod.configureUiServices, 'function', 'src/engine/index.js must export configureUiServices');

  console.log(JSON.stringify({
    verdict: 'PASS',
    registeredOperations: OPS.length,
    coreModules,
    engineModules,
    uiKitModules,
    uiKitExports: Object.keys(EXPECTED_UI_KIT_EXPORTS).length,
    componentModules: uiKitModules,
    uiDirectCoreImports: 0,
    uiGlobalHooks: 0,
    minimalUiImports: minimalImports,
    scope: 'Actual import boundaries (core, headless engine, standalone ui-kit, main UI zero core/globals, minimal native UI) and Base64 execution without DOM/fonts',
  }));
} finally {
  hook.deregister();
}
