// Verificações independentes em paralelo: tipos, testes, specs e build.
import { spawn } from 'node:child_process';

const run = (script) =>
  new Promise((resolve) => {
    let out = '';
    const p = spawn(`npm run --silent ${script}`, { shell: true, env: { ...process.env, OPENSPEC_TELEMETRY: '0' } });
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('exit', (code) => {
      console.log(`\n=== ${script}: ${code === 0 ? 'ok' : 'FALHOU'} ===\n${out.trim()}`);
      resolve(code === 0);
    });
  });

const ok = await Promise.all(['typecheck', 'test', 'spec', 'build'].map(run));
process.exit(ok.every(Boolean) ? 0 : 1);
