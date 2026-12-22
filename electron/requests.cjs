// O que a interface pode pedir. Todo o resto é recusado, inclusive outros arquivos do computador:
// numa página local, o Chromium deixaria o código da pessoa ler qualquer um por `file:`.
const path = require('node:path');
const { fileURLToPath } = require('node:url');

const INTERNAL = /^(data|blob|devtools|dada-python):/;

function allowed(url, dir) {
  if (INTERNAL.test(url)) return true;
  if (!url.startsWith('file:')) return false;
  try {
    const inside = path.relative(dir, fileURLToPath(url));
    return inside !== '' && !path.isAbsolute(inside) && inside.split(path.sep)[0] !== '..';
  } catch {
    return false;
  }
}

module.exports = { allowed };
