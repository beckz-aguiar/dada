// Entrega os arquivos do Python por um endereço próprio, `dada-python://app/<arquivo>`.
// Só leitura, e só os nomes da lista fechada: o núcleo e os pacotes do pyodide-lock.json.
const fs = require('node:fs');
const path = require('node:path');

const SCHEME = 'dada-python';
const CORE = ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'];
const TYPES = { '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json' };

function allowed(dir) {
  try {
    const { packages } = JSON.parse(fs.readFileSync(path.join(dir, 'pyodide-lock.json'), 'utf8'));
    return new Set([...CORE, ...Object.values(packages).map((p) => p.file_name)].filter((n) => path.basename(n) === n));
  } catch {
    return new Set();
  }
}

function server(dir) {
  let names;
  return async ({ url, method }) => {
    names ??= allowed(dir);
    let name = '';
    try { name = decodeURIComponent(new URL(url).pathname.slice(1)); } catch { /* endereço malformado: recusado abaixo */ }
    if (method !== 'GET' || !names.has(name)) return new Response('', { status: 404 });
    try {
      const body = await fs.promises.readFile(path.join(dir, name));
      return new Response(body, { headers: { 'content-type': TYPES[path.extname(name)] ?? 'application/octet-stream', 'access-control-allow-origin': '*' } });
    } catch {
      return new Response('', { status: 404 });
    }
  };
}

module.exports = { SCHEME, server };
