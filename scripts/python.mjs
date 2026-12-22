// Arquivos do Python que acompanham o Dada, em `python/`, fora do Git.
//   node scripts/python.mjs             baixa o que falta e confere tudo
//   node scripts/python.mjs --conferir  só confere, sem internet (usado no build)
// O núcleo vem do pacote `pyodide`, com a versão e o resumo fixados no package-lock.json.
// O resumo SHA-256 de cada pacote baixado vem do `pyodide-lock.json` desse mesmo pacote.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';

export const WANTED = ['pandas', 'matplotlib'];
const CORE = ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip'];
const root = fileURLToPath(new URL('..', import.meta.url));
export const DIR = join(root, 'python');
const SOURCE = join(root, 'node_modules', 'pyodide');
const sha = (data) => createHash('sha256').update(data).digest('hex');

/** Só os pacotes pedidos e o que eles precisam. O Pyodide recusa qualquer outro. */
export function closed(lock, wanted = WANTED) {
  const packages = {};
  const add = (name) => {
    const p = lock.packages[name];
    if (!p) throw new Error(`o Pyodide não oferece ${name}`);
    if (packages[name]) return;
    packages[name] = p;
    p.depends.forEach(add);
  };
  wanted.forEach(add);
  return { ...lock, packages: Object.fromEntries(Object.entries(packages).sort(([a], [b]) => a.localeCompare(b))) };
}

/** Nome de cada arquivo e o SHA-256 que ele precisa ter. */
export function expected(source = SOURCE) {
  const lock = closed(JSON.parse(readFileSync(join(source, 'pyodide-lock.json'), 'utf8')));
  const text = JSON.stringify(lock);
  return {
    version: JSON.parse(readFileSync(join(source, 'package.json'), 'utf8')).version,
    lock: text,
    files: new Map([
      ...CORE.map((f) => [f, sha(readFileSync(join(source, f)))]),
      ['pyodide-lock.json', sha(text)],
      ...Object.values(lock.packages).map((p) => [p.file_name, p.sha256]),
    ]),
  };
}

/** O que falta, mudou ou sobra na pasta. Lista vazia quando está tudo certo. */
export function problems(files, dir = DIR) {
  const there = existsSync(dir) ? readdirSync(dir) : [];
  return [
    ...[...files].flatMap(([name, hash]) => (!there.includes(name) ? [`falta ${name}`] : sha(readFileSync(join(dir, name))) !== hash ? [`${name} está diferente do original`] : [])),
    ...there.filter((name) => !files.has(name)).map((name) => `${name} não faz parte da lista`),
  ];
}

/** Arquivos de um .whl, que é um zip, cujo nome passa em `keep`. */
function unzip(data, keep) {
  let at = data.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1'));
  const total = data.readUInt16LE(at + 10);
  at = data.readUInt32LE(at + 16);
  const out = [];
  for (let i = 0; i < total; i++) {
    const [method, size, name, extra, comment, start] = [data.readUInt16LE(at + 10), data.readUInt32LE(at + 20), data.readUInt16LE(at + 28), data.readUInt16LE(at + 30), data.readUInt16LE(at + 32), data.readUInt32LE(at + 42)];
    const path = data.toString('utf8', at + 46, at + 46 + name);
    if (keep(path)) {
      const from = start + 30 + data.readUInt16LE(start + 26) + data.readUInt16LE(start + 28);
      const raw = data.subarray(from, from + size);
      out.push({ path, text: (method === 8 ? inflateRawSync(raw) : raw).toString('utf8') });
    }
    at += 46 + name + extra + comment;
  }
  return out;
}

/** Nome, versão e textos de licença do Python, do Pyodide e de cada pacote. */
export function licenses(dir = DIR) {
  const { info, packages } = JSON.parse(readFileSync(join(dir, 'pyodide-lock.json'), 'utf8'));
  const own = (file) => readFileSync(join(root, 'scripts', 'licencas', `${file}.txt`), 'utf8').trim();
  const { version } = JSON.parse(readFileSync(join(SOURCE, 'package.json'), 'utf8'));
  return [
    { name: 'Python', version: info.python, texts: [own('python'), own('python-componentes')] },
    { name: 'Pyodide', version, texts: [`Código-fonte: https://github.com/pyodide/pyodide/tree/${version}`, own('pyodide')] },
    { name: 'Emscripten', version: info.platform.replace('emscripten_', '').replaceAll('_', '.'), texts: [own('emscripten')] },
    ...Object.values(packages).map((p) => ({
      name: p.name,
      version: p.version,
      texts: [...new Set(unzip(readFileSync(join(dir, p.file_name)), (path) => /(^|[/_])(LICEN[CS]E|COPYING|NOTICE)[^/]*$/i.test(path) && !path.endsWith('.py')).map((f) => f.text.trim()))],
    })),
  ];
}

async function prepare({ version, lock, files }) {
  mkdirSync(DIR, { recursive: true });
  for (const name of readdirSync(DIR)) if (!files.has(name)) rmSync(join(DIR, name), { recursive: true });
  const put = (name, data) => {
    if (sha(data) !== files.get(name)) throw new Error(`${name} chegou diferente do esperado e foi descartado`);
    writeFileSync(join(DIR, `${name}.tmp`), data);
    renameSync(join(DIR, `${name}.tmp`), join(DIR, name));
  };
  await Promise.all([...files].map(async ([name, hash]) => {
    if (existsSync(join(DIR, name)) && sha(readFileSync(join(DIR, name))) === hash) return;
    if (name === 'pyodide-lock.json') return put(name, lock);
    if (CORE.includes(name)) return put(name, readFileSync(join(SOURCE, name)));
    const res = await fetch(`https://cdn.jsdelivr.net/pyodide/v${version}/full/${name}`);
    if (!res.ok) throw new Error(`${name} não pôde ser baixado (${res.status})`);
    put(name, Buffer.from(await res.arrayBuffer()));
    console.log(`baixado ${name}`);
  }));
}

if (process.argv[1] && fileURLToPath(import.meta.url).toLowerCase() === process.argv[1].toLowerCase()) {
  try {
    const want = expected();
    if (!process.argv.includes('--conferir')) await prepare(want);
    const bad = problems(want.files);
    if (bad.length) throw new Error(`os arquivos do Python não estão prontos:\n${bad.map((b) => `  - ${b}`).join('\n')}\nRode "npm run python" para preparar.`);
    console.log(`Python: ${want.files.size} arquivos conferidos.`);
  } catch (e) {
    console.error(`Erro: ${e.message}`);
    process.exit(1);
  }
}
