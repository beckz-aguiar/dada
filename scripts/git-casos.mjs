// Gera tests/git-casos.json com respostas do Git de verdade, para comparar com o simulador.
// Trabalha só em pastas temporárias e ignora a configuração do Git da máquina.
// Uso: node scripts/git-casos.mjs
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const root = mkdtempSync(join(tmpdir(), 'dada-git-'));
const none = join(root, 'vazio');
writeFileSync(none, '');
const env = {
  ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_'))),
  GIT_CONFIG_GLOBAL: none, GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0', GIT_EDITOR: 'true', LC_ALL: 'C',
  GIT_AUTHOR_NAME: 'Voce', GIT_AUTHOR_EMAIL: 'voce@exemplo.dada', GIT_COMMITTER_NAME: 'Voce', GIT_COMMITTER_EMAIL: 'voce@exemplo.dada',
};
const CONFIG = ['-c', 'core.autocrlf=false', '-c', 'core.safecrlf=false', '-c', 'pull.rebase=false', '-c', 'core.abbrev=7', '-c', 'init.defaultBranch=main', '-c', 'commit.gpgsign=false', '-c', 'log.decorate=short', '-c', 'advice.pushUnqualifiedRefName=false'];
let clock = 1_767_000_000;
function git(cwd, args) {
  clock += 60;
  const r = spawnSync('git', [...CONFIG, ...args], { cwd, encoding: 'utf8', env: { ...env, GIT_AUTHOR_DATE: `${clock} +0000`, GIT_COMMITTER_DATE: `${clock} +0000` } });
  return { ok: r.status === 0, out: `${r.stdout}${r.stderr}` };
}
const must = (cwd, args) => { const r = git(cwd, args); if (!r.ok) throw new Error(`${args.join(' ')}\n${r.out}`); return r; };
const split = (line) => [...line.matchAll(/"([^"]*)"|(\S+)/g)].map((m) => m[1] ?? m[2]);
function tree(dir, at = '') {
  return Object.assign({}, ...readdirSync(join(dir, at)).filter((f) => f !== '.git').map((f) => {
    const p = at ? `${at}/${f}` : f;
    return statSync(join(dir, p)).isDirectory() ? tree(dir, p) : { [p]: readFileSync(join(dir, p), 'utf8') };
  }));
}
const put = (dir, p, text) => { mkdirSync(dirname(join(dir, p)), { recursive: true }); writeFileSync(join(dir, p), text); };

/** Nenhum caminho da máquina pode ficar no arquivo, que é público. */
const hide = (text, bare) => [bare, bare.replaceAll('\\', '/')].flatMap((b) => [b, b.replace(/\.git$/, '')]).reduce((t, b) => t.replaceAll(b, 'URL'), text);

const lines = (n, t = 'linha') => `${Array.from({ length: n }, (_, i) => `${t} ${i + 1}`).join('\n')}\n`;
const START = { 'README.md': '# Vendas\n\nRelatório da loja.\n', 'metas.txt': 'jan 100\nfev 110\nmar 120\nabr 130\nmai 140\njun 150\njul 160\n', 'sql/receita.sql': 'SELECT loja,\n  sum(valor) AS receita\nFROM vendas\nWHERE status = 1\nGROUP BY loja;\n' };
const w = (path, find, to) => ({ edit: path, find, to });
const SCENES = {
  'editar, preparar e gravar': [
    'git status', w('metas.txt', 'fev 110', 'fev 115'), { write: 'notas.txt', text: 'uma\nduas\n' }, 'git status', 'git diff', 'git add metas.txt', 'git status', 'git diff', 'git diff --staged',
    w('metas.txt', 'jul 160', 'jul 170'), 'git status', 'git diff', 'git commit -m "Ajusta fevereiro"', 'git status', 'git log --oneline', 'git restore metas.txt', 'git status', 'git add .', 'git restore --staged notas.txt', 'git status', 'git add .', 'git commit -m "Notas"',
    { delete: 'notas.txt' }, 'git status', 'git add notas.txt', 'git status', 'git commit -m "Tira as notas"', 'git commit -m "Vazio"', 'git add sumiu.txt', 'git restore sumiu.txt', 'git log --oneline',
  ],
  'ignorar arquivos': [
    { write: '.gitignore', text: '# dados\n*.csv\nsaida/\n.env\n' }, { write: 'base.csv', text: '1\n' }, { write: 'saida/a.txt', text: '1\n' }, { write: 'dados/b.csv', text: '1\n' }, { write: 'dados/c.txt', text: '1\n' }, { write: '.env', text: 'x\n' },
    'git status', 'git add base.csv', 'git add .', 'git status', 'git commit -m "Ignora"',
  ],
  'avanço simples': ['git switch -c frete', w('metas.txt', 'jan 100', 'jan 90'), 'git add .', 'git commit -m "Janeiro"', { write: 'dados/novo.txt', text: lines(3) }, 'git add .', 'git commit -m "Novo"', 'git switch main', 'git merge frete', 'git log --oneline', 'git branch', 'git branch -d frete', 'git merge frete'],
  'merge sem avanço simples': ['git switch -c frete', w('metas.txt', 'jan 100', 'jan 90'), 'git add .', 'git commit -m "Janeiro"', 'git switch main', 'git merge --no-ff --no-edit frete', 'git log --oneline --graph', 'git merge frete', 'git branch -d frete'],
  'mudanças em trechos distantes': ['git switch -c frete', w('metas.txt', 'jan 100', 'jan 90'), 'git add .', 'git commit -m "Janeiro"', 'git switch main', w('metas.txt', 'jun 150', 'jun 155'), 'git add .', 'git commit -m "Junho"', 'git branch -d frete', 'git log --oneline --graph --all', 'git merge --no-edit frete', 'git log --oneline --graph', 'git status'],
  'conflito resolvido': ['git switch -c nova-meta', w('metas.txt', 'mar 120', 'mar 200'), 'git add .', 'git commit -m "Meta 200"', 'git switch main', w('metas.txt', 'mar 120', 'mar 125'), 'git add .', 'git commit -m "Meta 125"', 'git merge nova-meta', 'git status', 'git commit -m "cedo"', 'git switch nova-meta', 'git merge nova-meta', { write: 'metas.txt', text: START['metas.txt'].replace('mar 120', 'mar 200') }, 'git add metas.txt', 'git status', 'git commit --no-edit', 'git log --oneline --graph', 'git status'],
  'conflito com desistência': ['git switch -c nova-meta', w('metas.txt', 'mar 120', 'mar 200'), { write: 'extra.txt', text: 'x\n' }, 'git add .', 'git commit -m "Meta 200"', 'git switch main', w('metas.txt', 'mar 120', 'mar 125'), 'git add .', 'git commit -m "Meta 125"', w('README.md', '# Vendas', '# Vendas 2'), 'git merge nova-meta', 'git merge --abort', 'git status', 'git merge --abort'],
  'apagado de um lado e mudado do outro': ['git switch -c limpa', { delete: 'metas.txt' }, 'git add metas.txt', 'git commit -m "Apaga"', 'git switch main', w('metas.txt', 'mar 120', 'mar 125'), 'git add .', 'git commit -m "Muda"', 'git merge limpa', 'git status'],
  'mudança pendente protegida': ['git switch -c frete', w('metas.txt', 'jan 100', 'jan 90'), 'git add .', 'git commit -m "Janeiro"', 'git switch main', w('metas.txt', 'jul 160', 'jul 1'), 'git switch frete', 'git merge frete', 'git add .', 'git switch frete', 'git merge frete', 'git restore --staged metas.txt', 'git restore metas.txt', w('README.md', '# Vendas', '# Loja'), 'git switch frete', 'git status', 'git switch nada', 'git switch -c frete', 'git switch frete'],
  'arquivo novo no caminho': ['git switch -c frete', { write: 'n.txt', text: 'a\n' }, 'git add .', 'git commit -m "N"', 'git switch main', { write: 'n.txt', text: 'b\n' }, 'git switch frete', 'git merge frete'],
  'reverter': [w('metas.txt', 'mar 120', 'mar 12'), 'git add .', 'git commit -m "Erro na meta"', w('README.md', '# Vendas', '# Loja'), 'git add .', 'git commit -m "Nome"', 'git revert --no-edit HEAD~1', 'git log --oneline', 'git status'],
  'reverter com conflito': [w('metas.txt', 'mar 120', 'mar 12'), 'git add .', 'git commit -m "Erro na meta"', w('metas.txt', 'mar 12', 'mar 13'), 'git add .', 'git commit -m "Outra meta"', 'git revert --no-edit HEAD~1', 'git status', 'git revert --abort', 'git status'],
  'enviar e receber': [w('metas.txt', 'jan 100', 'jan 90'), 'git add .', 'git commit -m "Janeiro"', 'git status', 'git push', 'git push', 'git status', { colleague: w('metas.txt', 'jul 160', 'jul 165'), message: 'Julho' }, 'git status', 'git fetch', 'git status', 'git pull', 'git log --oneline', 'git fetch', 'git pull'],
  'envio recusado': [{ colleague: w('metas.txt', 'jul 160', 'jul 165'), message: 'Julho' }, w('metas.txt', 'jan 100', 'jan 90'), 'git add .', 'git commit -m "Janeiro"', 'git push', 'git fetch', 'git push', 'git status', 'git pull --no-edit', 'git push', 'git log --oneline --graph'],
  'pull com conflito': [{ colleague: w('metas.txt', 'jan 100', 'jan 165'), message: 'Janeiro da Ana' }, w('metas.txt', 'jan 100', 'jan 90'), 'git add .', 'git commit -m "Janeiro"', 'git pull --no-edit', 'git status'],
  'branch no remoto': ['git switch -c frete', w('metas.txt', 'jan 100', 'jan 90'), 'git add .', 'git commit -m "Janeiro"', 'git push', 'git pull', 'git push -u origin frete', 'git status', 'git branch -a', { colleague: w('README.md', 'da loja', 'das lojas'), message: 'Texto', branch: 'texto' }, 'git fetch', 'git switch texto', 'git status', 'git branch -a', 'git log --oneline --graph --all'],
  'três linhas': ['git branch a', 'git branch b', w('metas.txt', 'jan 100', 'jan 90'), 'git add .', 'git commit -m "M1"', 'git switch a', { write: 'a.txt', text: 'a\n' }, 'git add .', 'git commit -m "A1"', 'git switch b', { write: 'b.txt', text: 'b\n' }, 'git add .', 'git commit -m "B1"', 'git switch main', 'git merge --no-edit a', 'git merge --no-edit b', 'git log --oneline --graph'],
};

function play(name, steps) {
  const dir = join(root, name.replace(/\W+/g, '-'));
  const [bare, seed, me] = ['remoto.git', 'colega', 'eu'].map((d) => join(dir, d));
  mkdirSync(dir);
  must(dir, ['init', '-q', '--bare', bare]);
  must(dir, ['clone', '-q', bare, seed]);
  for (const [p, t] of Object.entries(START)) put(seed, p, t);
  must(seed, ['add', '.']); must(seed, ['commit', '-q', '-m', 'Começo']); must(seed, ['push', '-q', '-u', 'origin', 'main']);
  must(dir, ['clone', '-q', bare, me]);
  return steps.map((s) => {
    if (typeof s === 'string') {
      const r = git(me, split(s).slice(1));
      return { do: s, ok: r.ok, out: hide(r.out, bare), files: tree(me) };
    }
    if (s.colleague) {
      const b = s.branch ?? 'main';
      must(seed, ['fetch', '-q']);
      if (b === 'main') { must(seed, ['switch', '-q', 'main']); must(seed, ['merge', '-q', 'origin/main']); } else must(seed, ['switch', '-q', '-c', b, 'origin/main']);
      const { edit, find, to } = s.colleague;
      put(seed, edit, readFileSync(join(seed, edit), 'utf8').replace(find, to));
      must(seed, ['commit', '-q', '-a', '-m', s.message]); must(seed, ['push', '-q', 'origin', b]);
    } else if (s.edit) {
      const old = readFileSync(join(me, s.edit), 'utf8');
      if (!old.includes(s.find)) throw new Error(`${name}: falta ${s.find}`);
      put(me, s.edit, old.replace(s.find, s.to));
    } else if (s.write) put(me, s.write, s.text);
    else rmSync(join(me, s.delete));
    return { do: s };
  });
}

// Junções de três textos sorteadas. As linhas são distintas, para que só exista uma comparação possível.
let seedN = 7;
const rnd = (n) => { seedN = (Math.imul(seedN, 1103515245) + 12345) >>> 0; return Math.floor((seedN / 2 ** 32) * n); };
function mutate(base, tag, shared) {
  const out = [...base];
  for (let k = 0, n = 1 + rnd(3); k < n; k++) {
    const i = rnd(out.length + 1);
    const text = shared[rnd(shared.length)] && rnd(3) === 0 ? shared[rnd(shared.length)] : `${tag}${rnd(1000)}`;
    if (out.includes(text)) continue;
    const kind = rnd(3);
    if (kind === 0) out.splice(i, 0, text);
    else if (kind === 1) out.splice(i, 1 + rnd(2), text);
    else out.splice(i, 1 + rnd(2));
  }
  return out;
}
const joins = [];
for (let k = 0; k < 150; k++) {
  const base = Array.from({ length: 4 + rnd(12) }, (_, i) => `l${i}`);
  const shared = ['x1', 'x2', 'x3'];
  const [o, a, b] = [base, mutate(base, 'a', shared), mutate(base, 'b', shared)].map((l) => l.map((x) => `${x}\n`).join(''));
  for (const [f, t] of [['o', o], ['a', a], ['b', b]]) writeFileSync(join(root, f), t);
  const r = spawnSync('git', ['merge-file', '-p', '-L', 'HEAD', '-L', 'base', '-L', 'outra', 'a', 'o', 'b'], { cwd: root, encoding: 'utf8', env });
  joins.push({ base: o, ours: a, theirs: b, text: r.stdout, conflicts: r.status });
}

const scenes = Object.fromEntries(Object.entries(SCENES).map(([n, s]) => [n, play(n, s)]));
const text = JSON.stringify(scenes);
if (text.includes('dada-git-') || text.includes('Users')) throw new Error('Sobrou caminho da máquina nas respostas.');
const version = execFileSync('git', ['--version'], { encoding: 'utf8' }).trim();
writeFileSync('tests/git-casos.json', `${JSON.stringify({ version, start: START, scenes, joins }, null, 1)}\n`);
if (existsSync(root) && root.startsWith(tmpdir())) rmSync(root, { recursive: true, force: true });
console.log(`${version}: ${Object.keys(scenes).length} roteiros e ${joins.length} junções`);
