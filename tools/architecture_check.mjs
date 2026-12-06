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
      assert(
        !/\/src\/(ui|ui-kit|ui-minimal|nodeview)\/|\/public\/fonts\//.test(path),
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
  await import('../src/core/registerAll.js');
  const { OPS, getOp, defaultParams } = await import('../src/core/registry.js');
  assert(OPS.length > 0);
  const base = getOp('base64');
  assert.equal(await base.decode('SGVsbG8=', defaultParams(base)), 'Hello');
  const coreModules = loaded.size;

  // 2. Headless engine facade
  layer = 'engine';
  loaded.clear();
  const { createToolboxEngine } = await import('../src/engine/index.js');
  const engine = createToolboxEngine();
  const res = await engine.executeOp('base64', { dir: 'decode', input: 'SGVsbG8=' });
  assert.equal(res.ok, true);
  assert.equal(res.text, 'Hello');
  const engineModules = loaded.size;

  // 3. Standalone UI primitives & motion kit
  layer = 'ui-kit';
  loaded.clear();
  const uiKit = await import('../src/ui-kit/index.js');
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

  // Verify standalone ui-kit tokens stylesheet (compact radii + nonlinear easing, zero fonts)
  const uiKitTokens = await readFile(new URL('../src/ui-kit/tokens.css', import.meta.url), 'utf8');
  for (const token of ['--r-xs: 4px', '--r-sm: 6px', '--r-md: 8px', '--r-lg: 10px', '--r-xl: 12px', '--r-full: 999px', 'cubic-bezier(.22, 1, .36, 1)']) {
    assert(uiKitTokens.includes(token), `src/ui-kit/tokens.css missing required token: ${token}`);
  }
  assert(!/@font-face|public\/fonts|Cheonhyeong/i.test(uiKitTokens), 'src/ui-kit/tokens.css must have zero font-file dependencies');

  // +1. Ultra-minimal native browser controls shell (exclusively ../engine/)
  const minimalAppSource = await readFile(new URL('../src/ui-minimal/app.js', import.meta.url), 'utf8');
  const minimalImports = extractModuleSpecifiers(minimalAppSource);
  assert(minimalImports.length > 0, 'src/ui-minimal/app.js must import ../engine/');
  for (const spec of minimalImports) {
    assert(
      /^\.\.\/engine\/[^'"]+$/.test(spec),
      `src/ui-minimal/app.js may import ONLY ../engine/, found: ${spec}`,
    );
  }
  const minimalHtml = await readFile(new URL('../minimal.html', import.meta.url), 'utf8');
  const minimalCss = await readFile(new URL('../src/ui-minimal/layout.css', import.meta.url), 'utf8');
  assert(
    !/src\/ui\/|src\/ui-kit\/|public\/fonts|@font-face|Cheonhyeong/i.test(minimalHtml + '\n' + minimalCss),
    'minimal.html and src/ui-minimal/layout.css must have zero UI/ui-kit/font dependencies',
  );

  // Guard: forbid browser-native <input type="number"> spinners in main UI (use createNumberStepper)
  const nativeNumberViolations = [];
  const mainUiDirs = [new URL('../src/ui/', import.meta.url), new URL('../src/nodeview/ui/', import.meta.url)];
  const mainUiFiles = [new URL('../src/main.js', import.meta.url)];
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

  console.log(JSON.stringify({
    verdict: 'PASS',
    registeredOperations: OPS.length,
    coreModules,
    engineModules,
    uiKitModules,
    uiKitExports: Object.keys(EXPECTED_UI_KIT_EXPORTS).length,
    componentModules: uiKitModules,
    minimalUiImports: minimalImports,
    scope: 'Actual import boundaries (core, headless engine, standalone ui-kit, minimal native UI) and Base64 execution without DOM/fonts',
  }));
} finally {
  hook.deregister();
}
