import { appendFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { parse } from 'yaml';
import { licenses } from './scripts/python.mjs';

/** Transforma cada trilha .yaml em módulo JS durante o build. */
const yaml = () => ({
  name: 'dada-yaml',
  transform(code, id) {
    if (!id.endsWith('.yaml')) return null;
    return { code: `export default ${JSON.stringify(parse(code))}`, map: null, moduleType: 'js' };
  },
});

/** O Vite lista as licenças do código principal, mas não as do worker de SQL nem as do Python. */
const workerLicenses = () => ({
  name: 'dada-licencas',
  apply: 'build',
  enforce: 'post',
  writeBundle({ dir }, bundle) {
    if (!bundle['licencas.md']) return; // o worker tem um build próprio
    const { version, license } = JSON.parse(readFileSync('node_modules/sql.js/package.json', 'utf8'));
    appendFileSync(join(dir, 'licencas.md'), `\n## sql.js - ${version} (${license})\n\nInclui o SQLite, que é de domínio público.\n\n${readFileSync('node_modules/sql.js/LICENSE', 'utf8')}`);
    appendFileSync(join(dir, 'licencas.md'), licenses().map((l) => `\n## ${l.name} - ${l.version}\n\n${l.texts.join('\n\n')}\n`).join(''));
  },
});

export default defineConfig({
  base: './',
  plugins: [yaml(), react(), workerLicenses()],
  // O Pyodide chega por import(), que exige um worker em formato de módulo.
  worker: { format: 'es' },
  build: { target: 'esnext', chunkSizeWarningLimit: 1500, license: { fileName: 'licencas.md' } },
  server: { port: 5199, strictPort: true },
  test: { include: ['tests/**/*.test.ts'] },
});
