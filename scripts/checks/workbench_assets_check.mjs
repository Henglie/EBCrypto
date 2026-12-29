import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const output = process.argv[process.argv.indexOf('--output') + 1];
assert(process.argv.includes('--output') && output, '--output <evidence.json> required');
const commands = [
  ['scripts/checks/ui_styles_contract_check.mjs'],
  ['scripts/checks/workbench_controller_check.mjs'],
  ['scripts/checks/workbench_presentation_check.mjs'],
  ['scripts/checks/ui_adapter_contract_check.mjs'],
  ['scripts/checks/architecture_check.mjs'],
  ['scripts/checks/worker_lifecycle_check.mjs'],
  ['scripts/checks/io_mode_check.mjs'],
  ['scripts/checks/component_motion_check.mjs'],
  ['scripts/checks/ui_plugin_host_check.mjs'],
  ['scripts/checks/ui_conformance_check.mjs'],
  ['工具/_i18n_diff.mjs', 'en'],
];
const results = commands.map(args => {
  const stdout = execFileSync(process.execPath, args, { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 });
  console.log(stdout.trim());
  return { command: ['node', ...args].join(' '), stdout };
});
const sha = async path => createHash('sha256').update(await readFile(path)).digest('hex');
const generated = ['src/generated/sw-assets.js', 'src/generated/sw-packs.js', 'sw.js'];
const hashes = async paths => Object.fromEntries(await Promise.all(paths.map(async path => [path, await sha(path)])));
execFileSync(process.execPath, ['scripts/build/gen_sw_assets.mjs'], { encoding: 'utf8' });
const first = await hashes(generated);
execFileSync(process.execPath, ['scripts/build/gen_sw_assets.mjs'], { encoding: 'utf8' });
const second = await hashes(generated);
assert.deepEqual(second, first, 'SW generation must be byte-idempotent');
const swSource = await readFile('src/generated/sw-assets.js', 'utf8');
assert(swSource.includes('/src/engine/workbenchController.js'), 'Shared controller must be precached');
assert(swSource.includes('/src/engine/workbenchPresentation.js'), 'Shared disclosure and handoff must be precached');
assert(swSource.includes('/src/engine/applicationController.js'), 'Shared route parser must be precached');
const sourceSha256 = await hashes([
  'src/engine/workbenchController.js', 'src/engine/index.js', 'src/main.js',
  'src/ui-minimal/app.js', 'src/ui-minimal/dom.js', 'src/ui-minimal/shell.js', 'src/ui-minimal/views/opView.js',
  'src/i18n/zh.js', 'src/i18n/en.js', 'docs/workbench-controller.md',
  'src/engine/applicationController.js', 'src/engine/workbenchPresentation.js',
  'src/ui/recipeView.js', 'src/ui-minimal/views/recipeView.js',
  'src/ui/tokens.css', 'src/ui/primitives.css', 'src/ui/shell.css', 'src/ui-minimal/layout.css',
]);
const cards = (await readFile('多Agent协作.md', 'utf8')).match(/^### \[(?:MT|T|HUMAN)\d+\]/gm).map(value => value.slice(5, -1));
assert.equal(cards.length, new Set(cards).size, 'Card identifiers must remain unique');
try {
  const previous = JSON.parse(await readFile(output, 'utf8'));
  if (previous.cards) assert.deepEqual([...cards].sort(), previous.cards, 'Card identifier set changed during this batch');
} catch (error) { if (error.code !== 'ENOENT') throw error; }
const report = { verdict: 'PASS', results, sw: { first, second, revision: swSource.match(/ASSET_REV\s*=\s*["']([^"']+)/)?.[1] || null }, sourceSha256, cards: [...cards].sort() };
await writeFile(output, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ verdict: report.verdict, checks: commands.length, swIdempotent: true, sourceSha256 }));
