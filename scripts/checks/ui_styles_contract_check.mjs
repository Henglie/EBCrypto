import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
const sources = Object.fromEntries(await Promise.all(['tokens', 'primitives', 'shell'].map(async name => [name, await readFile(new URL(`../../src/ui/${name}.css`, import.meta.url), 'utf8')])));
const entry = [...html.matchAll(/href="(src\/ui\/[^\"]+\.css)"/g)].map(match => match[1]);
assert.deepEqual(entry, ['src/ui/fonts.css', 'src/ui/tokens.css', 'src/ui/primitives.css', 'src/ui/shell.css']);
for (const [name, css] of Object.entries(sources)) assert(!/@import\b/.test(css), `${name}: no legacy import wrappers`);
assert(!/(?:mt575|mt582)-/.test(sources.primitives + sources.shell), 'Retired task selectors must not return');
assert(!/#[\da-f]{3,8}\b|\brgba?\(/i.test(sources.primitives.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '')), 'Primitive colour literals belong to tokens');
const retired = ['app', 'controls', 'theme', 'refinement', 'expressive', 'allOpsView', 'codeImageViewer', 'decodeStrength', 'envPanel', 'exhaustiveView', 'familyOverflow', 'localToolsPage', 'opWorkbench', 'pluginPanel', 'recipeView', 'themes', 'themes-m3', 'topbar-responsive', 'topbarActions', 'universalViewer'];
const files = await readdir(new URL('../../src/ui/', import.meta.url));
for (const name of retired) assert(!files.includes(`${name}.css`), `Retired patch remains: ${name}`);
for (const name of ['gameInputEditor', 'gmComplianceView', 'gmProjectView', 'imageOpsViewer', 'lovelyPngPage', 'rsaCtfPage', 'stegSolvePage', 'stegSolveView', 'symbolKeyboard']) {
  const css = await readFile(new URL(`../../src/ui/${name}.css`, import.meta.url), 'utf8');
  assert(!/(?:^|[;{])\s*(?:background(?:-color)?|color|border(?:-radius)?|font(?:-size)?|box-shadow|animation|transition)\s*:/m.test(css), `${name}: adapter is layout only`);
}
console.log(JSON.stringify({ verdict: 'PASS', entryLayers: 3, retiredPatches: retired.length, layoutOnlyAdapters: 9, sharedPaintTokens: (sources.tokens.match(/--paint-\d+:/g) || []).length }));
