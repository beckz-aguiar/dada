import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pathToFileURL } from 'node:url';
import { closed, DIR, expected, licenses, problems } from '../scripts/python.mjs';

const { server } = createRequire(import.meta.url)('../electron/python.cjs') as { server: (dir: string) => (q: { url: string; method: string }) => Promise<Response> };
const { allowed } = createRequire(import.meta.url)('../electron/requests.cjs') as { allowed: (url: string, dir: string) => boolean };
const names = ['pandas', 'numpy', 'matplotlib', 'contourpy', 'cycler', 'fonttools', 'kiwisolver', 'packaging', 'Pillow', 'pyparsing', 'python-dateutil', 'pytz', 'six'];
const { files } = expected();

describe('arquivos do Python', () => {
  let dir: string;
  beforeAll(() => { dir = mkdtempSync(join(tmpdir(), 'dada-python-')); for (const f of files.keys()) copyFileSync(join(DIR, f), join(dir, f)); });
  afterAll(() => rmSync(dir, { recursive: true }));

  it('a pasta está completa, com os 13 pacotes', () => {
    expect(problems(files)).toEqual([]);
    expect(Object.keys(JSON.parse(readFileSync(join(DIR, 'pyodide-lock.json'), 'utf8')).packages).sort()).toEqual(names.map((n) => n.toLowerCase()).sort());
  });

  it('acusa arquivo alterado, ausente e a mais', () => {
    const six = [...files.keys()].find((f) => f.startsWith('six-'))!;
    const data = readFileSync(join(dir, six));
    data[100]! ^= 1;
    writeFileSync(join(dir, six), data);
    rmSync(join(dir, 'python_stdlib.zip'));
    writeFileSync(join(dir, 'outro.whl'), '');
    expect(problems(files, dir).sort()).toEqual(['falta python_stdlib.zip', 'outro.whl não faz parte da lista', `${six} está diferente do original`].sort());
  });

  it('recusa pacote que o Pyodide não oferece', () => {
    expect(() => closed({ packages: {} }, ['nada'])).toThrow('não oferece nada');
  });

  it('o endereço interno só entrega nomes da lista', async () => {
    const ask = async (path: string, method = 'GET') => (await server(dir)({ url: `dada-python://app/${path}`, method })).status;
    expect(await ask('pyodide.mjs')).toBe(200);
    // Está na pasta, mas não na lista
    expect(await ask('outro.whl')).toBe(404);
    for (const path of ['', '..%2Fpackage.json', '..%5Cpackage.json', '%', 'C:%5CWindows%5Cwin.ini', 'pyodide.mjs%00']) expect(await ask(path), path).toBe(404);
    expect(await ask('pyodide.mjs', 'POST')).toBe(404);
  });
});

it('a interface só pede os próprios arquivos', () => {
  const app = join(tmpdir(), 'app', 'dist');
  const url = (...p: string[]) => pathToFileURL(join(app, ...p)).href;
  for (const ok of [url('index.html'), url('assets', 'a b.js'), 'data:,x', 'blob:null/1', 'dada-python://app/x']) expect(allowed(ok, app), ok).toBe(true);
  for (const no of [url('..', 'dada.json'), url('..', 'dist-2', 'x'), url(), `${url('assets')}/..%2F..%2Fdada.json`, `${url('assets')}/%2e%2e/%2e%2e/dada.json`, 'file:///C:/Windows/win.ini', 'file://servidor/pasta/x', 'https://example.com/', 'wss://example.com', 'http://localhost']) expect(allowed(no, app), no).toBe(false);
});

it('reúne a licença do Python, do Pyodide e dos 13 pacotes', () => {
  const list = licenses();
  expect(list.map((l) => l.name)).toEqual(expect.arrayContaining(['Python', 'Pyodide', 'Emscripten', ...names]));
  for (const l of list) {
    expect(l.version, l.name).toMatch(/^\d/);
    expect(l.texts.join('\n'), l.name).toMatch(/copyright|public domain|license/i);
    expect(l.texts.join('\n').length, l.name).toBeGreaterThan(600);
  }
  expect(list.find((l) => l.name === 'numpy')!.texts.length).toBeGreaterThan(5);
});
