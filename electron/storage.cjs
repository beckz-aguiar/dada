// Gravação em disco. Sem dependência do Electron para poder ser testada sozinha.
const fs = require('node:fs');
const path = require('node:path');

const FILE = 'dada.json';
const PREVIOUS = 'dada.anterior.json';

function isReadable(text) {
  try {
    const data = JSON.parse(text);
    return Boolean(data) && data.app === 'dada';
  } catch {
    return false;
  }
}

function readIfExists(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch (e) {
    if (e.code === 'ENOENT') return null;
    throw e;
  }
}

/** Guarda uma cópia do arquivo com problema, sem nunca apagá-lo. */
function quarantine(dir) {
  const file = path.join(dir, FILE);
  if (fs.existsSync(file)) fs.renameSync(file, path.join(dir, `dada.corrompido-${Date.now()}.json`));
  return readPrevious(dir);
}

function readPrevious(dir) {
  const previous = readIfExists(path.join(dir, PREVIOUS));
  return previous !== null && isReadable(previous) ? previous : null;
}

function load(dir) {
  const current = readIfExists(path.join(dir, FILE));
  if (current !== null && isReadable(current)) return { text: current, recovered: false };
  if (current !== null) return { text: quarantine(dir), recovered: true };
  const previous = readPrevious(dir);
  return { text: previous, recovered: previous !== null };
}

const versionOf = (text) => (text !== null && isReadable(text) ? JSON.parse(text).version : undefined);

/**
 * Antes de gravar num formato mais novo, guarda o arquivo antigo à parte.
 * Se a cópia falhar, o erro sobe e nada é substituído.
 */
function keepOldFormat(dir, version) {
  for (const name of [FILE, PREVIOUS]) {
    const old = readIfExists(path.join(dir, name));
    const from = versionOf(old);
    if (from === undefined) continue;
    if (!(from < version)) return;
    let target = path.join(dir, `dada.v${from}.json`);
    const kept = readIfExists(target);
    if (kept === old) return;
    if (kept !== null) target = path.join(dir, `dada.v${from}-${Date.now()}.json`);
    fs.writeFileSync(target, old, { encoding: 'utf8', flag: 'wx', flush: true });
    return;
  }
}

/** Escreve num temporário, guarda o atual como anterior e troca. */
function save(dir, text) {
  if (!isReadable(text)) throw new Error('Conteúdo inválido: nada foi gravado.');
  fs.mkdirSync(dir, { recursive: true });
  keepOldFormat(dir, versionOf(text));
  const file = path.join(dir, FILE);
  const tmp = `${file}.tmp`;
  const fd = fs.openSync(tmp, 'w');
  try {
    fs.writeFileSync(fd, text, 'utf8');
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  if (fs.existsSync(file)) fs.copyFileSync(file, path.join(dir, PREVIOUS));
  fs.renameSync(tmp, file);
}

function canWrite(dir) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    const probe = path.join(dir, `.teste-${process.pid}`);
    fs.writeFileSync(probe, '');
    fs.unlinkSync(probe);
    return true;
  } catch {
    return false;
  }
}

/** Portátil grava ao lado do executável; se não puder, usa a pasta do usuário. */
function resolveDataDir({ override, portableDir, userData }) {
  if (override) return override;
  if (portableDir) {
    const beside = path.join(portableDir, 'DadaDados');
    if (canWrite(beside)) return beside;
  }
  return path.join(userData, 'dados');
}

module.exports = { load, save, quarantine, resolveDataDir, isReadable, FILE, PREVIOUS };
