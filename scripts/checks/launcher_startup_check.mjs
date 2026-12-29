// Optional services may be slow or unavailable; static serving and shutdown
// must remain available. All fixtures use isolated roots and ephemeral ports.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { freePort, request, stopLauncher } from './launcher_test_helpers.mjs';
const at = process.argv.indexOf('--exe');
const executable = resolve(at < 0 ? 'Start-Windows.exe' : process.argv[at + 1]);
const base = resolve('platforms/launcher-native/build');
await mkdir(base, { recursive: true });
const fixture = await mkdtemp(join(base, 'startup 中文 '));
await mkdir(join(fixture, 'src')); await mkdir(join(fixture, 'mcp'));
const index = '<!doctype html><title>Isolated launcher startup</title>';
const minimal = '<!doctype html><title>Isolated minimal launcher startup</title>';
await writeFile(join(fixture, 'index.html'), index);
await writeFile(join(fixture, 'minimal.html'), minimal);
await writeFile(join(fixture, 'src/main.js'), 'export const fixture = true;');
await writeFile(join(fixture, 'mcp/launcher-service.mjs'), `import {writeFileSync} from 'node:fs';
writeFileSync('service-pid.txt', String(process.pid));
process.stdin.resume(); process.stdin.on('end', () => process.exit());
setInterval(() => {}, 1000);`);
const result = { executable, fixture, checks: 0, samples: [] };
try {
  for (const early of [false, true, false, true]) {
    const port = await freePort();
    const start = performance.now();
    const child = spawn(executable, ['--root', fixture, '--port', String(port), '--no-bridge', '--no-open', '--panel'],
      { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, EBCRYPTO_MCP_ENABLED: 'true', EBCRYPTO_MCP_PORT: '0' } });
    let output = ''; child.stdout.on('data', v => { output += v; }); child.stderr.on('data', v => { output += v; });
    const watchdog = setTimeout(() => child.kill(), 12000);
    try {
      let first;
      for (let i = 0; i < 100; i++) {
        try { first = await request(port, '/'); break; } catch { await new Promise(r => setTimeout(r, 10)); }
      }
      assert.equal(first?.body.toString(), index, output); result.checks++;
      const minRes = await request(port, '/minimal.html');
      assert.equal(minRes?.status, 200, output);
      assert.equal(minRes?.body.toString(), minimal, output); result.checks++;
      const http = performance.now() - start;
      assert(http < 1500, `Static HTTP waited for MCP: ${http} ms`); result.checks++;
      if (!early) await new Promise(r => setTimeout(r, 350));
      const stopping = performance.now();
      const exited = once(child, 'exit'); child.stdin.write('0\n'); await exited;
      const shutdown = performance.now() - stopping;
      assert.equal(child.exitCode, 0, output); result.checks++;
      assert(shutdown < 2000, `Shutdown waited for optional-service timeout: ${shutdown} ms`); result.checks++;
      let pid; try { pid = Number(await readFile(join(fixture, 'service-pid.txt'), 'utf8')); } catch { /* Cancelled before spawn. */ }
      if (pid) {
        let alive = true;
        for (let i = 0; i < 30 && alive; i++) { try { process.kill(pid, 0); await new Promise(r => setTimeout(r, 20)); } catch { alive = false; } }
        assert(!alive, `Owned MCP child ${pid} survived launcher exit`); result.checks++;
      }
      result.samples.push({ early, http, shutdown });
    } finally { clearTimeout(watchdog); await stopLauncher(child); }
  }
  result.verdict = 'PASS';
} finally {
  await writeFile(join(fixture, 'results.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
}
