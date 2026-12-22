// Leitor e execução dos comandos. A resposta imita a do Git, e a nota explica em português.
import { markerLine, patch } from './lines';
import { addCommit, blocked, changed, globToRegExp, has, headTree, ignored, isIn, knownTips, ME, mergeBase, mergeTrees, missing, moveTo, ordered, overLimit, put, reach, situation, statOf, type Commit, type Files, type Repo } from './repo';
import { asciiGraph, topological } from './graph';

export interface Reply {
  repo: Repo;
  /** Texto do terminal. */
  out: string;
  note: string;
  ok: boolean;
  /** Pergunta a fazer antes; com `force`, o comando segue. */
  confirm?: string;
}

const done = (repo: Repo, out: string, note = ''): Reply => ({ repo, out, note, ok: true });
const fail = (repo: Repo, out: string, note: string): Reply => ({ repo, out, note, ok: false });

export const COMMANDS: { name: string; use: string; text: string }[] = [
  { name: 'status', use: 'git status', text: 'mostra o que mudou e o que está preparado' },
  { name: 'diff', use: 'git diff', text: 'mostra as linhas alteradas; com `--staged`, as preparadas' },
  { name: 'log', use: 'git log --oneline', text: 'mostra o histórico; com `--graph --all`, desenha as branches' },
  { name: 'add', use: 'git add arquivo', text: 'prepara a mudança; `git add .` prepara tudo' },
  { name: 'commit', use: 'git commit -m "mensagem"', text: 'grava no histórico o que está preparado' },
  { name: 'restore', use: 'git restore arquivo', text: 'descarta a edição; com `--staged`, só tira do preparo' },
  { name: 'revert', use: 'git revert commit', text: 'cria um commit que desfaz outro' },
  { name: 'branch', use: 'git branch', text: 'lista as branches; `-a` inclui as remotas e `-d nome` apaga' },
  { name: 'switch', use: 'git switch nome', text: 'troca de branch; com `-c`, cria e entra' },
  { name: 'checkout', use: 'git checkout nome', text: 'forma antiga do switch; aqui serve só para branches' },
  { name: 'merge', use: 'git merge nome', text: 'junta outra branch à atual; `--abort` desiste' },
  { name: 'clone', use: 'git clone endereço', text: 'copia o repositório remoto para cá' },
  { name: 'fetch', use: 'git fetch', text: 'baixa as novidades sem mexer nos seus arquivos' },
  { name: 'pull', use: 'git pull', text: 'baixa e integra na branch atual' },
  { name: 'push', use: 'git push', text: 'envia os commits; `-u origin nome` liga a branch ao remoto' },
];
const HERE = COMMANDS.map((c) => c.name);
/** Existem no Git, mas não neste treino. */
const ELSEWHERE = ['rebase', 'reset', 'stash', 'tag', 'cherry-pick', 'init', 'config', 'remote', 'rm', 'mv', 'show', 'blame', 'bisect', 'clean', 'submodule', 'worktree', 'reflog', 'gc', 'grep', 'archive', 'describe', 'apply', 'am', 'format-patch', 'lfs', 'notes', 'shortlog', 'sparse-checkout'];

/** Letras a trocar, tirar, pôr ou inverter para ir de uma palavra à outra. */
function distance(a: string, b: string): number {
  const rows = [Array.from({ length: b.length + 1 }, (_, i) => i)];
  for (let i = 1; i <= a.length; i++) {
    const [row, next] = [rows[i - 1]!, [i]];
    for (let j = 1; j <= b.length; j++) {
      next.push(Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j]!, rows[i - 2]![j - 2]! + 1);
    }
    rows.push(next);
  }
  return rows[a.length]![b.length]!;
}
const nearest = (word: string, list: string[]) => list.map((w) => ({ w, d: distance(word, w) })).filter((x) => x.d <= Math.max(1, Math.floor(word.length / 3))).sort((a, b) => a.d - b.d)[0]?.w;

/** Separa em palavras, respeitando aspas. Devolve texto com o problema, se houver. */
export function words(line: string): string[] | string {
  const out: string[] = [];
  let word: string | null = null;
  let quote = '';
  for (const c of line.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").trim().replace(/^\$\s+/, '')) {
    if (quote) { if (c === quote) quote = ''; else word += c; }
    else if (c === '"' || c === "'") { quote = c; word ??= ''; }
    else if (/\s/.test(c)) { if (word !== null) { out.push(word); word = null; } }
    else if (/[|&;<>`$]/.test(c)) return `Este terminal roda um comando por vez, sem \`${c}\`. Execute um, veja o resultado e siga para o próximo.`;
    else word = (word ?? '') + c;
  }
  if (quote) return `Faltou fechar as aspas (\`${quote}\`). No terminal de verdade, ele ficaria esperando o resto do texto.`;
  if (word !== null) out.push(word);
  return out;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const names = (list: string[]) => list.map((p) => `\`${p}\``).join(', ');
const title = (c: Commit) => c.message.split('\n')[0]!;

// --- textos no formato do Git

function totals(before: Files, after: Files): string {
  const s = statOf(before, after);
  const [add, del] = [s.reduce((n, x) => n + x.added, 0), s.reduce((n, x) => n + x.removed, 0)];
  return ` ${plural(s.length, 'file', 'files')} changed${add || !del ? `, ${plural(add, 'insertion(+)', 'insertions(+)')}` : ''}${del || !add ? `, ${plural(del, 'deletion(-)', 'deletions(-)')}` : ''}`;
}
const modes = (before: Files, after: Files) => statOf(before, after).filter((x) => x.kind !== 'edit').map((x) => ` ${x.kind === 'new' ? 'create' : 'delete'} mode 100644 ${x.path}`);
function stat(before: Files, after: Files): string {
  const s = statOf(before, after);
  const wide = Math.max(...s.map((x) => x.path.length));
  const digits = Math.max(...s.map((x) => String(x.added + x.removed).length));
  const most = Math.max(...s.map((x) => x.added + x.removed));
  const scale = (n: number) => (most <= 40 ? n : n && Math.max(1, Math.round((n * 40) / most)));
  return [...s.map((x) => ` ${x.path.padEnd(wide)} | ${String(x.added + x.removed).padStart(digits)}${x.added + x.removed ? ' ' : ''}${'+'.repeat(scale(x.added))}${'-'.repeat(scale(x.removed))}`), totals(before, after), ...modes(before, after)].join('\n');
}
function patchText(before: Files, after: Files, paths = changed(before, after)): string {
  return paths.filter((p) => before[p] !== after[p]).map((p) => {
    const [b, a] = [before[p], after[p]];
    return [
      `diff --git a/${p} b/${p}`,
      ...(b === undefined ? ['new file mode 100644'] : a === undefined ? ['deleted file mode 100644'] : []),
      `--- ${b === undefined ? '/dev/null' : `a/${p}`}`,
      `+++ ${a === undefined ? '/dev/null' : `b/${p}`}`,
      ...patch(b ?? '', a ?? '').map((l) => ({ head: '', same: ' ', add: '+', del: '-' })[l.kind] + l.text),
    ].join('\n');
  }).join('\n');
}

function tracked(r: Repo): string[] {
  const up = r.upstream.includes(r.head) ? r.tracking[r.head] : undefined;
  if (!up) return [];
  const [ahead, behind] = [missing(r, r.branches[r.head]!, up).length, missing(r, up, r.branches[r.head]!).length];
  const name = `'origin/${r.head}'`;
  if (ahead && behind) return [`Your branch and ${name} have diverged,`, `and have ${ahead} and ${behind} different commits each, respectively.`, '  (use "git pull" if you want to integrate the remote branch with yours)', ''];
  if (ahead) return [`Your branch is ahead of ${name} by ${plural(ahead, 'commit', 'commits')}.`, '  (use "git push" to publish your local commits)', ''];
  if (behind) return [`Your branch is behind ${name} by ${plural(behind, 'commit', 'commits')}, and can be fast-forwarded.`, '  (use "git pull" to update your local branch)', ''];
  return [`Your branch is up to date with ${name}.`, ''];
}

/** Pasta em que nada é rastreado aparece uma vez só, como no Git. */
function foldUntracked(r: Repo, paths: string[]): string[] {
  const known = Object.keys(r.index);
  return [...new Set(paths.map((p) => {
    const parts = p.split('/');
    for (let i = 1; i < parts.length; i++) {
      const dir = `${parts.slice(0, i).join('/')}/`;
      if (!known.some((k) => k.startsWith(dir))) return dir;
    }
    return p;
  }))];
}

function statusText(r: Repo): string {
  const s = situation(r);
  const now = headTree(r);
  const kind = (before: Files, after: Files, p: string) => (before[p] === undefined ? 'new file:   ' : after[p] === undefined ? 'deleted:    ' : 'modified:   ');
  const out = [`On branch ${r.head}`, ...tracked(r)];
  if (r.merging?.kind === 'merge') out.push(...(s.conflicts.length ? ['You have unmerged paths.', '  (fix conflicts and run "git commit")', '  (use "git merge --abort" to abort the merge)', ''] : ['All conflicts fixed but you are still merging.', '  (use "git commit" to conclude merge)', '']));
  if (r.merging?.kind === 'revert') out.push(`You are currently reverting commit ${r.merging.theirs}.`, ...(s.conflicts.length ? ['  (fix conflicts and run "git revert --continue")'] : ['  (all conflicts fixed: run "git revert --continue")']), '  (use "git revert --abort" to cancel the revert operation)', '');
  if (s.staged.length) out.push('Changes to be committed:', ...(r.merging?.kind === 'merge' ? [] : ['  (use "git restore --staged <file>..." to unstage)']), ...s.staged.map((p) => `\t${kind(now, r.index, p)}${p}`), '');
  if (s.conflicts.length) out.push('Unmerged paths:', ...(r.merging!.kind === 'revert' ? ['  (use "git restore --staged <file>..." to unstage)'] : []), s.conflicts.some((p) => now[p] === undefined || r.commits[r.merging!.theirs]!.files[p] === undefined) && r.merging!.kind === 'merge' ? '  (use "git add/rm <file>..." as appropriate to mark resolution)' : '  (use "git add <file>..." to mark resolution)', ...s.conflicts.map((p) => `\t${now[p] === undefined ? 'deleted by us:   ' : r.commits[r.merging!.theirs]!.files[p] === undefined ? 'deleted by them: ' : 'both modified:   '}${p}`), '');
  if (s.unstaged.length) out.push('Changes not staged for commit:', `  (use "git add${s.unstaged.some((p) => r.files[p] === undefined) ? '/rm' : ''} <file>..." to update what will be committed)`, '  (use "git restore <file>..." to discard changes in working directory)', ...s.unstaged.map((p) => `\t${kind(r.index, r.files, p)}${p}`), '');
  if (s.untracked.length) out.push('Untracked files:', '  (use "git add <file>..." to include in what will be committed)', ...foldUntracked(r, s.untracked).map((p) => `\t${p}`), '');
  if (!s.staged.length && !r.merging) {
    if (s.unstaged.length) out.push('no changes added to commit (use "git add" and/or "git commit -a")');
    else if (s.untracked.length) out.push('nothing added to commit but untracked files present (use "git add" to track)');
    else out.push('nothing to commit, working tree clean');
  } else if (!s.staged.length && s.conflicts.length) out.push('no changes added to commit (use "git add" and/or "git commit -a")');
  return out.join('\n').trimEnd();
}

/** Branches que apontam para o commit, com a atual primeiro. */
export function refsOf(r: Repo, id: string): string[] {
  return [
    ...(r.branches[r.head] === id ? [`HEAD -> ${r.head}`] : []),
    ...Object.keys(r.tracking).filter((b) => r.tracking[b] === id).sort().map((b) => `origin/${b}`),
    ...Object.keys(r.branches).filter((b) => b !== r.head && r.branches[b] === id).sort(),
  ];
}

// --- nomes

/** Aceita branch, origin/branch, HEAD, HEAD~n e o começo do identificador. */
export function resolve(r: Repo, name: string): string | undefined {
  const m = /^(.+?)(?:~(\d*)|\^)?$/.exec(name);
  if (!m) return undefined;
  const base = m[1]!;
  const remote = base.startsWith('origin/') ? r.tracking[base.slice(7)] : undefined;
  let id = base === 'HEAD' ? r.branches[r.head] : has(r.branches, base) ? r.branches[base] : remote;
  if (!id && /^[0-9a-f]{4,}$/.test(base)) {
    const found = [...reach(r, ...knownTips(r))].filter((x) => x.startsWith(base));
    if (found.length === 1) id = found[0];
  }
  const up = name === base ? 0 : m[2] ? Number(m[2]) : 1;
  for (let i = 0; i < up && id; i++) id = r.commits[id]!.parents[0];
  return id;
}
const badName = (name: string) => !/^[\p{L}\p{N}][\p{L}\p{N}._/-]*$/u.test(name) || /\.\.|\/\/|\.lock$|[/.]$/.test(name) || name === 'HEAD' || name.startsWith('origin/');

const UNKNOWN_OPTION = (r: Repo, cmd: string, option: string) => fail(r, `error: option \`${option}' não disponível neste treino`, `A opção \`${option}\` do \`git ${cmd}\` não faz parte deste treino. Digite \`git help\` para ver o que você pode usar.`);

function matching(paths: string[], arg: string): string[] {
  const clean = arg.replace(/^\.\//, '').replace(/\/$/, '');
  if (clean === '.' || clean === '') return paths;
  const re = new RegExp(`^${globToRegExp(clean)}(/|$)`);
  return paths.filter((p) => re.test(p));
}

function overwrite(r: Repo, target: Files, action: 'checkout' | 'merge'): Reply | null {
  const b = blocked(r, target);
  if (!b.local.length && !b.untracked.length) return null;
  const local = b.local.length > 0;
  const list = local ? b.local : b.untracked;
  const verb = action === 'merge' ? 'merge' : 'switch branches';
  return fail(r, `error: ${local ? 'Your local changes to the following files' : 'The following untracked working tree files'} would be overwritten by ${action}:\n${list.map((p) => `\t${p}`).join('\n')}\nPlease ${local ? 'commit your changes or stash them' : 'move or remove them'} before you ${verb}.\nAborting`,
    `O Git recusou para não apagar o que você tem em ${names(list)}. ${local ? 'Faça o commit dessa mudança ou descarte-a com `git restore`, e tente de novo.' : 'Esse arquivo ainda não está em nenhum commit daqui. Faça o commit dele ou apague-o antes.'}`);
}

// --- comandos

type Run = (r: Repo, args: string[], now: Date, force: boolean) => Reply;

function status(r: Repo, args: string[]): Reply {
  if (args.length) return UNKNOWN_OPTION(r, 'status', args[0]!);
  const s = situation(r);
  const parts = [
    s.conflicts.length && `em conflito: ${names(s.conflicts)}`,
    s.staged.length && `preparado para o próximo commit: ${names(s.staged)}`,
    s.unstaged.length && `alterado, mas ainda fora do preparo: ${names(s.unstaged)}`,
    s.untracked.length && `novo, que o Git ainda não acompanha: ${names(s.untracked)}`,
  ].filter(Boolean);
  return done(r, statusText(r), parts.length ? `Neste momento, ${parts.join('; ')}.` : 'Tudo o que está na pasta já está no último commit. Este comando só consulta.');
}

function diffCmd(r: Repo, args: string[]): Reply {
  const staged = args.some((a) => a === '--staged' || a === '--cached');
  const rest = args.filter((a) => a !== '--staged' && a !== '--cached' && a !== '--');
  const bad = rest.find((a) => a.startsWith('-'));
  if (bad) return UNKNOWN_OPTION(r, 'diff', bad);
  // Arquivo novo não aparece no diff até ser preparado.
  const after = staged ? r.index : Object.fromEntries(Object.entries(r.files).filter(([p]) => has(r.index, p)));
  const before = staged ? headTree(r) : r.index;
  const all = changed(before, after);
  for (const a of rest) if (!matching([...Object.keys(before), ...Object.keys(r.files)], a).length) return fail(r, `fatal: ambiguous argument '${a}': unknown revision or path not in the working tree.`, `Não há arquivo chamado \`${a}\`. Neste treino, o \`git diff\` compara só os seus arquivos, não branches nem commits.`);
  const text = patchText(before, after, rest.length ? all.filter((p) => rest.some((a) => matching([p], a).length)) : all);
  if (text) return done(r, text, `Linhas com \`-\` saíram e com \`+\` entraram. A comparação é entre ${staged ? 'o preparo e o último commit' : 'a pasta e o preparo'}.`);
  const s = situation(r);
  return done(r, '', staged ? 'Não há nada preparado.' : s.staged.length ? 'Nada fora do preparo. O que você já preparou aparece com `git diff --staged`.' : s.untracked.length ? 'Nenhum arquivo acompanhado mudou. Arquivo novo só aparece aqui depois do `git add`, com `--staged`.' : 'Nenhuma linha mudou.');
}

function log(r: Repo, args: string[]): Reply {
  const bad = args.find((a) => a.startsWith('-') && !['--oneline', '--graph', '--all', '--decorate'].includes(a));
  if (bad) return UNKNOWN_OPTION(r, 'log', bad);
  const start = args.filter((a) => !a.startsWith('-'));
  const from = start.map((a) => resolve(r, a));
  const lost = from.findIndex((id) => !id);
  if (lost >= 0) return fail(r, `fatal: ambiguous argument '${start[lost]}': unknown revision or path not in the working tree.`, `Não encontrei \`${start[lost]}\`. Use o nome de uma branch ou o começo do identificador de um commit.`);
  const tips = args.includes('--all') ? knownTips(r) : from.length ? from as string[] : [r.branches[r.head]!];
  const list = ordered(r, reach(r, ...tips)).reverse();
  const deco = (c: Commit) => { const refs = refsOf(r, c.id); return refs.length ? ` (${refs.join(', ')})` : ''; };
  const line = (c: Commit) => `${c.id}${deco(c)} ${title(c)}`;
  const note = 'O mais recente vem primeiro. `HEAD` marca onde você está, e `origin/` é a última posição conhecida do remoto.';
  if (args.includes('--graph')) return done(r, asciiGraph(topological(list), line), `${note} No desenho, cada coluna é uma linha de trabalho.`);
  if (args.includes('--oneline')) return done(r, list.map(line).join('\n'), note);
  return done(r, list.map((c) => [`commit ${c.id}${deco(c)}`, ...(c.parents.length > 1 ? [`Merge: ${c.parents.join(' ')}`] : []), `Author: ${c.author}`, `Date:   ${new Date(c.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}`, '', ...c.message.split('\n').map((l) => `    ${l}`)].join('\n')).join('\n\n'), `${note} Com \`--oneline\`, cada commit ocupa uma linha.`);
}

function add(r: Repo, args: string[]): Reply {
  const everything = args.some((a) => a === '-A' || a === '--all');
  const list = args.filter((a) => a !== '-A' && a !== '--all' && a !== '--');
  const bad = list.find((a) => a.startsWith('-'));
  if (bad) return UNKNOWN_OPTION(r, 'add', bad);
  if (everything) list.push('.');
  if (!list.length) return fail(r, "Nothing specified, nothing added.\nhint: Maybe you wanted to say 'git add .'?", 'Diga o que preparar: `git add nome-do-arquivo`, ou `git add .` para tudo.');
  const all = [...new Set([...Object.keys(r.files), ...Object.keys(r.index)])];
  const picked = new Set<string>();
  for (const a of list) {
    const found = matching(all, a);
    const free = found.filter((p) => has(r.index, p) || !ignored(r, p));
    if (!found.length && a !== '.') return fail(r, `fatal: pathspec '${a}' did not match any files`, `Não há arquivo chamado \`${a}\`. Confira a grafia com \`ls\`.${nearest(a, all) ? ` Você quis dizer \`${nearest(a, all)}\`?` : ''}`);
    if (!free.length && found.length && a !== '.') return fail(r, `The following paths are ignored by one of your .gitignore files:\n${a}\nhint: Use -f if you really want to add them.`, `\`${a}\` está no \`.gitignore\`, então fica fora do repositório. É o comportamento esperado.`);
    for (const p of free) picked.add(p);
  }
  let { index } = r;
  for (const p of picked) index = put(index, p, r.files[p]);
  const merging = r.merging && { ...r.merging, conflicts: r.merging.conflicts.filter((p) => !picked.has(p)) };
  const solved = (r.merging?.conflicts.length ?? 0) - (merging?.conflicts.length ?? 0);
  const next = { ...r, index, merging };
  const news = [...picked].filter((p) => r.index[p] !== r.files[p]);
  if (solved) return done(next, '', `Conflito marcado como resolvido em ${plural(solved, 'arquivo', 'arquivos')}. ${merging!.conflicts.length ? `Falta ${names(merging!.conflicts)}.` : `Conclua com \`git ${r.merging!.kind === 'merge' ? 'commit' : 'revert --continue'}\`.`}`);
  return done(next, '', news.length ? `Preparado para o próximo commit: ${names(news)}. Se editar de novo, prepare de novo.` : 'Não havia mudança nova para preparar.');
}

function commit(r: Repo, args: string[], now: Date, force: boolean): Reply {
  let message: string | null = null;
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!;
    if (a === '-m' || a === '--message') {
      if (args[i + 1] === undefined) return fail(r, "error: switch `m' requires a value", 'Faltou a mensagem depois de `-m`, entre aspas: `git commit -m "Corrige o cálculo do frete"`.');
      message = message === null ? args[++i]! : `${message}\n\n${args[++i]!}`;
    } else if (a === '--no-edit' && r.merging) continue;
    else if (/^-a?m?$|^--all$|^-am$/.test(a) && a !== '-') return fail(r, `error: option \`${a}' não disponível neste treino`, 'Aqui o preparo é feito à parte, para você praticar a escolha: use `git add` e depois `git commit -m`. No Git de verdade, o `-a` prepara sozinho os arquivos já acompanhados.');
    else if (a.startsWith('-')) return UNKNOWN_OPTION(r, 'commit', a);
    else return fail(r, `error: pathspec '${a}' did not match any file(s) known to git`, 'A mensagem precisa estar entre aspas, depois de `-m`: `git commit -m "Corrige o cálculo do frete"`.');
  }
  const m = r.merging;
  if (m?.conflicts.length) return fail(r, `${m.conflicts.map((p) => `U\t${p}`).join('\n')}\nerror: Committing is not possible because you have unmerged files.\nhint: Fix them up in the work tree, and then use 'git add/rm <file>'\nhint: as appropriate to mark resolution and make a commit.\nfatal: Exiting because of an unresolved conflict.`, `Ainda há conflito em ${names(m.conflicts)}. Escolha o conteúdo final, prepare com \`git add\` e faça o commit.`);
  const before = headTree(r);
  if (!m && !changed(before, r.index).length) return fail(r, statusText(r), situation(r).unstaged.length || situation(r).untracked.length ? 'Não há nada preparado. Escolha o que entra com `git add` e repita o commit.' : 'Não há mudança para guardar: a pasta está igual ao último commit.');
  if (message === null && !m) return fail(r, 'Aborting commit due to empty commit message.', 'Sem `-m`, o Git abriria um editor de texto para você escrever a mensagem. Aqui, use `git commit -m "mensagem"`.');
  message = (message ?? m!.message).trim();
  if (!message) return fail(r, 'Aborting commit due to empty commit message.', 'A mensagem está vazia. Diga o que mudou e por quê, para quem vier depois.');
  if (m && !force) {
    const left = m.paths.map((p) => ({ p, line: markerLine(r.index[p] ?? '') })).find((x) => x.line > 0);
    if (left) return { ...fail(r, '', ''), confirm: `O arquivo ${left.p} ainda tem marca de conflito na linha ${left.line}. O Git aceitaria o commit assim, e as marcas ficariam no projeto. Concluir mesmo assim?` };
  }
  const tip = r.branches[r.head]!;
  const made = addCommit(r, { parents: m?.kind === 'merge' ? [tip, m.theirs] : [tip], message, author: ME, files: r.index }, now);
  const repo: Repo = { ...made.repo, merging: null, branches: { ...r.branches, [r.head]: made.id } };
  const out = `[${r.head} ${made.id}] ${message.split('\n')[0]}`;
  if (m?.kind === 'merge') return done(repo, out, `Merge concluído. O commit \`${made.id}\` tem dois pais: a sua linha e a que entrou.`);
  return done(repo, [out, ...(changed(before, r.index).length ? [totals(before, r.index), ...modes(before, r.index)] : [])].join('\n'), `O commit \`${made.id}\` foi gravado no histórico **local**, e a branch \`${r.head}\` avançou para ele.${repo.upstream.includes(r.head) ? ' Para enviar, use `git push`.' : ''}`);
}

function restore(r: Repo, args: string[]): Reply {
  const staged = args.some((a) => a === '--staged' || a === '-S');
  const list = args.filter((a) => a !== '--staged' && a !== '-S' && a !== '--');
  const bad = list.find((a) => a.startsWith('-'));
  if (bad) return UNKNOWN_OPTION(r, 'restore', bad);
  if (!list.length) return fail(r, 'fatal: you must specify path(s) to restore', 'Diga qual arquivo: `git restore nome-do-arquivo`.');
  const from = staged ? headTree(r) : r.index;
  const picked = new Set<string>();
  for (const a of list) {
    const found = matching([...new Set([...Object.keys(from), ...(staged ? Object.keys(r.index) : [])])], a);
    if (!found.length) return fail(r, `error: pathspec '${a}' did not match any file(s) known to git`, has(r.files, a) ? `\`${a}\` é novo, e o Git ainda não guarda versão nenhuma dele. Para descartá-lo, apague o arquivo.` : `Não há arquivo chamado \`${a}\`.`);
    found.forEach((p) => picked.add(p));
  }
  const conflict = [...picked].find((p) => r.merging?.conflicts.includes(p));
  if (conflict) return fail(r, `error: path '${conflict}' is unmerged`, 'Este arquivo está em conflito. Resolva-o ou desista do merge com `git merge --abort`.');
  let { files, index } = r;
  const touched = [...picked].filter((p) => (staged ? index[p] : files[p]) !== from[p]);
  for (const p of touched) if (staged) index = put(index, p, from[p]); else files = put(files, p, from[p]);
  if (!touched.length) return done(r, '', 'Não havia o que desfazer.');
  return done({ ...r, files, index }, '', staged ? `${names(touched)} saiu do preparo. A sua edição continua no arquivo.` : `A edição de ${names(touched)} foi descartada, e o arquivo voltou ao que estava ${situation(r).staged.some((p) => picked.has(p)) ? 'no preparo' : 'no último commit'}. O Git não guarda o que foi descartado aqui.`);
}

function branch(r: Repo, args: string[]): Reply {
  const [first, second] = args;
  if (!first || first === '-a' || first === '--all' || first === '-r') {
    const mine = first === '-r' ? [] : Object.keys(r.branches).sort().map((b) => `${b === r.head ? '*' : ' '} ${b}`);
    const theirs = first ? Object.keys(r.tracking).sort().map((b) => `  ${first === '-r' ? '' : 'remotes/'}origin/${b}`) : [];
    return done(r, [...mine, ...theirs].join('\n'), 'O asterisco marca a branch em que você está.');
  }
  if (first === '-d' || first === '--delete') {
    if (!second) return fail(r, 'fatal: branch name required', 'Diga qual branch apagar: `git branch -d nome`.');
    const id = r.branches[second];
    if (!has(r.branches, second) || !id) return fail(r, `error: branch '${second}' not found`, `Não há branch local chamada \`${second}\`.`);
    if (second === r.head) return fail(r, `error: cannot delete branch '${second}' used by worktree`, 'Você está nesta branch. Troque para outra antes de apagá-la.');
    const safe = isIn(r, id, r.branches[r.head]!) || (r.upstream.includes(second) && has(r.tracking, second) && isIn(r, id, r.tracking[second]!));
    if (!safe) return fail(r, `error: the branch '${second}' is not fully merged`, `\`${second}\` tem commits que só existem nela. O Git recusa para você não perdê-los. Faça o merge antes.`);
    const { [second]: _, ...branches } = r.branches;
    return done({ ...r, branches, upstream: r.upstream.filter((b) => b !== second) }, `Deleted branch ${second} (was ${id}).`, 'Só o ponteiro sumiu. Os commits continuam no histórico de quem os recebeu.');
  }
  if (first.startsWith('-')) return UNKNOWN_OPTION(r, 'branch', first);
  if (second) return fail(r, `fatal: too many arguments`, 'Aqui, a branch nova nasce sempre do commit atual: `git branch nome`.');
  const made = create(r, first);
  return made.ok ? done(made.repo, '', `A branch \`${first}\` aponta para o commit atual. Você continua na \`${r.head}\`: para entrar nela, use \`git switch ${first}\`.`) : made;
}

function create(r: Repo, name: string): Reply {
  if (badName(name)) return fail(r, `fatal: '${name}' is not a valid branch name`, 'Use letras, números e hífen, sem espaço: `corrige-frete`.');
  if (has(r.branches, name)) return fail(r, `fatal: a branch named '${name}' already exists`, `Essa branch já existe. Para entrar nela, use \`git switch ${name}\`.`);
  const crash = Object.keys(r.branches).find((b) => b.startsWith(`${name}/`) || name.startsWith(`${b}/`));
  if (crash) return fail(r, `fatal: cannot lock ref 'refs/heads/${name}': 'refs/heads/${crash}' exists`, `O nome entra em choque com a branch \`${crash}\`. Escolha outro.`);
  return done({ ...r, branches: { ...r.branches, [name]: r.branches[r.head]! } }, '');
}

/** Mudanças que acompanham a troca de branch. */
const carried = (r: Repo) => changed(headTree(r), Object.fromEntries(Object.entries(r.files).filter(([p]) => has(r.index, p)))).map((p) => `${headTree(r)[p] === undefined ? 'A' : r.files[p] === undefined ? 'D' : 'M'}\t${p}`);

function switchTo(r: Repo, args: string[], cmd: 'switch' | 'checkout'): Reply {
  const creates = cmd === 'switch' ? ['-c', '--create'] : ['-b'];
  const [first, second, third] = args;
  if (!first) return fail(r, 'fatal: missing branch or commit argument', `Diga para qual branch ir: \`git ${cmd} nome\`.`);
  if (creates.includes(first)) {
    if (!second) return fail(r, `error: switch \`${first[1]}' requires a value`, `Faltou o nome da branch: \`git ${cmd} ${first} nome\`.`);
    if (third) return fail(r, 'fatal: too many arguments', 'Aqui, a branch nova nasce sempre do commit atual.');
    const made = create(r, second);
    if (!made.ok) return made;
    if (r.merging) return fail(r, 'fatal: cannot switch branch while merging', 'Há um merge pela metade. Conclua ou desista dele antes de trocar.');
    return done({ ...made.repo, head: second }, `Switched to a new branch '${second}'`, `A branch \`${second}\` nasceu no commit atual, e os próximos commits entram nela.${situation(r).unstaged.length + situation(r).staged.length ? ' As mudanças que você ainda não guardou vieram junto.' : ''}`);
  }
  if (first === '--' || (cmd === 'checkout' && !has(r.branches, first) && has(r.files, first))) return fail(r, 'error: não disponível neste treino', 'Aqui o `checkout` serve só para branches. Para descartar a edição de um arquivo, use `git restore nome-do-arquivo`.');
  if (first.startsWith('-')) return UNKNOWN_OPTION(r, cmd, first);
  if (second) return fail(r, 'fatal: only one reference expected', 'Diga uma branch só.');
  if (r.merging) return fail(r, 'fatal: cannot switch branch while merging', 'Há um merge pela metade. Conclua ou desista dele antes de trocar.');
  if (first === r.head) return done(r, [...carried(r), `Already on '${first}'`, ...tracked(r)].join('\n').trimEnd(), 'Você já está nesta branch.');
  const fresh = !has(r.branches, first) && has(r.tracking, first);
  const id = fresh ? r.tracking[first] : has(r.branches, first) ? r.branches[first] : undefined;
  if (!id) {
    const near = nearest(first, Object.keys({ ...r.branches, ...r.tracking }));
    const commitish = resolve(r, first);
    return fail(r, commitish ? `fatal: a branch is expected, got commit '${first}'` : cmd === 'switch' ? `fatal: invalid reference: ${first}` : `error: pathspec '${first}' did not match any file(s) known to git`, commitish ? 'Entrar em um commit, sem branch, fica fora deste treino. Troque para uma branch.' : `Não há branch chamada \`${first}\`. ${near ? `Você quis dizer \`${near}\`? ` : ''}Para criá-la, use \`git switch -c ${first}\`.`);
  }
  const target = r.commits[id]!.files;
  const stop = overwrite(r, target, 'checkout');
  if (stop) return stop;
  const repo: Repo = { ...r, ...moveTo(r, target), head: first, branches: { ...r.branches, [first]: id }, upstream: fresh ? [...r.upstream, first] : r.upstream };
  const s = situation(repo);
  return done(repo, `${carried(repo).map((l) => `${l}\n`).join('')}${fresh ? `branch '${first}' set up to track 'origin/${first}'.\nSwitched to a new branch` : 'Switched to branch'} '${first}'${fresh ? '' : ['', ...tracked(repo)].join('\n').trimEnd()}`, `Os arquivos da pasta agora são os da \`${first}\`.${s.staged.length + s.unstaged.length ? ` A mudança que você não guardou em ${names([...new Set([...s.staged, ...s.unstaged])])} veio junto.` : ''}`);
}

/** Parte comum de merge e pull. */
function join(r: Repo, theirs: string, o: { source: string; label: string; message: string; noFf?: boolean }, now: Date): Reply {
  const tip = r.branches[r.head]!;
  if (isIn(r, theirs, tip)) return done(r, 'Already up to date.', `A \`${r.head}\` já tem tudo o que há em \`${o.source}\`.`);
  const target = r.commits[theirs]!.files;
  const now_ = headTree(r);
  const base = mergeBase(r, tip, theirs)!;
  if (base.id === tip && !o.noFf) {
    const stop = overwrite(r, target, 'merge');
    if (stop) return { ...stop, out: `Updating ${tip}..${theirs}\n${stop.out}` };
    return done({ ...r, ...moveTo(r, target), branches: { ...r.branches, [r.head]: theirs } }, `Updating ${tip}..${theirs}\nFast-forward${changed(now_, target).length ? `\n${stat(now_, target)}` : ''}`, `A \`${r.head}\` não tinha commits próprios, então o ponteiro apenas avançou até \`${o.source}\`. Não foi preciso criar commit de merge.`);
  }
  const m = mergeTrees(base.files, now_, target, o.label);
  const staged = changed(now_, r.index);
  const stop = staged.length ? fail(r, `error: Your local changes to the following files would be overwritten by merge:\n  ${staged.join(' ')}`, `Há mudança preparada e não guardada em ${names(staged)}. Faça o commit dela antes do merge.`) : overwrite(r, m.files, 'merge');
  if (stop) return stop;
  const moved = moveTo(r, m.files);
  if (m.conflicts.length) {
    let { index } = moved;
    for (const p of m.conflicts) index = put(index, p, now_[p]);
    return fail({ ...r, files: moved.files, index, merging: { kind: 'merge', theirs, source: o.source, message: o.message, conflicts: m.conflicts, paths: changed(now_, m.files) } },
      [...m.notes, 'Automatic merge failed; fix conflicts and then commit the result.'].join('\n'),
      `As duas linhas mudaram o mesmo trecho de ${names(m.conflicts)}, e o Git precisa que você decida. Abra o arquivo, escolha o conteúdo final, use \`git add\` e conclua com \`git commit\`. Para desistir, \`git merge --abort\`.`);
  }
  const made = addCommit(r, { parents: [tip, theirs], message: o.message, author: ME, files: m.files }, now);
  return done({ ...made.repo, ...moved, branches: { ...r.branches, [r.head]: made.id } }, [...m.notes, "Merge made by the 'ort' strategy.", ...(changed(now_, m.files).length ? [stat(now_, m.files)] : [])].join('\n'), `As duas linhas tinham commits próprios, e o Git juntou as mudanças em um commit de merge, \`${made.id}\`, com dois pais.`);
}

function giveUp(r: Repo, kind: 'merge' | 'revert'): Reply {
  if (r.merging?.kind !== kind) return fail(r, kind === 'merge' ? 'fatal: There is no merge to abort (MERGE_HEAD missing).' : 'error: no cherry-pick or revert in progress\nfatal: revert failed', `Não há ${kind} em andamento.`);
  let { files, index } = r;
  const now = headTree(r);
  for (const p of r.merging.paths) { files = put(files, p, now[p]); index = put(index, p, now[p]); }
  return done({ ...r, files, index, merging: null }, '', 'Desistência feita. Arquivos e histórico voltaram ao que eram antes.');
}

const merge: Run = (r, args, now, force) => {
  if (args.includes('--abort')) return giveUp(r, 'merge');
  if (args.includes('--continue')) return r.merging?.kind === 'merge' ? commit(r, [], now, force) : fail(r, 'fatal: There is no merge in progress (MERGE_HEAD missing).', 'Não há merge em andamento.');
  const noFf = args.includes('--no-ff');
  const rest = args.filter((a) => a !== '--no-ff' && a !== '--no-edit');
  const bad = rest.find((a) => a.startsWith('-'));
  if (bad) return UNKNOWN_OPTION(r, 'merge', bad);
  if (r.merging) return fail(r, r.merging.conflicts.length ? 'error: Merging is not possible because you have unmerged files.\nfatal: Exiting because of an unresolved conflict.' : 'fatal: You have not concluded your merge (MERGE_HEAD exists).\nPlease, commit your changes before you merge.', 'Há outra junção pela metade. Conclua ou desista dela antes.');
  if (rest.length !== 1) return fail(r, rest.length ? 'fatal: mais de uma branch não está disponível neste treino' : 'fatal: No remote for the current branch.', `Diga o que trazer para a \`${r.head}\`: \`git merge nome-da-branch\`.`);
  const name = rest[0]!;
  const id = resolve(r, name);
  if (!id) return fail(r, `merge: ${name} - not something we can merge`, `Não encontrei a branch \`${name}\`. Veja as que existem com \`git branch -a\`.`);
  const into = r.head === 'main' ? '' : ` into ${r.head}`;
  const kind = has(r.branches, name) ? 'branch' : name.startsWith('origin/') ? 'remote-tracking branch' : 'commit';
  return join(r, id, { source: name, label: name, message: `Merge ${kind} '${name}'${into}`, noFf }, now);
};

const revert: Run = (r, args, now, force) => {
  if (args.includes('--abort')) return giveUp(r, 'revert');
  if (args.includes('--continue')) return r.merging?.kind === 'revert' ? commit(r, [], now, force) : fail(r, 'error: no cherry-pick or revert in progress\nfatal: revert failed', 'Não há revert em andamento.');
  const rest = args.filter((a) => a !== '--no-edit');
  const bad = rest.find((a) => a.startsWith('-'));
  if (bad) return UNKNOWN_OPTION(r, 'revert', bad);
  if (r.merging) return fail(r, 'error: Reverting is not possible because you have unmerged files.', 'Há uma junção pela metade. Conclua ou desista dela antes.');
  if (rest.length !== 1) return fail(r, 'usage: git revert <commit>', 'Diga qual commit desfazer. O identificador aparece em `git log --oneline`.');
  const id = resolve(r, rest[0]!);
  if (!id) return fail(r, `fatal: bad revision '${rest[0]}'`, `Não encontrei o commit \`${rest[0]}\`. Copie o identificador do \`git log --oneline\`.`);
  const c = r.commits[id]!;
  if (c.parents.length > 1) return fail(r, `error: commit ${id} is a merge but no -m option was given.\nfatal: revert failed`, 'Desfazer um commit de merge exige escolher qual dos dois pais manter, e isso fica fora deste treino. Reverta o commit que trouxe o problema.');
  const before = c.parents[0] ? r.commits[c.parents[0]]!.files : {};
  const tree = headTree(r);
  const m = mergeTrees(c.files, tree, before, `parent of ${id} (${title(c)})`);
  const staged = changed(tree, r.index);
  const dirty = staged.length ? staged : blocked(r, m.files).local;
  if (dirty.length) return fail(r, 'error: your local changes would be overwritten by revert.\nhint: commit your changes or stash them to proceed.\nfatal: revert failed', `Guarde ou descarte antes a mudança em ${names(dirty)}.`);
  const message = `Revert "${title(c)}"\n\nThis reverts commit ${id}.`;
  const moved = moveTo(r, m.files);
  const next: Repo = { ...r, ...moved };
  if (m.conflicts.length) {
    let { index } = moved;
    for (const p of m.conflicts) index = put(index, p, tree[p]);
    return fail({ ...next, index, merging: { kind: 'revert', theirs: id, source: `antes de ${id}`, message, conflicts: m.conflicts, paths: changed(tree, m.files) } }, [...m.notes, `error: could not revert ${id}... ${title(c)}`, "hint: After resolving the conflicts, mark them with", "hint: \"git add/rm <pathspec>\", then run", 'hint: "git revert --continue".'].join('\n'), `Outros commits mexeram no mesmo trecho depois. Decida o conteúdo final de ${names(m.conflicts)}, prepare com \`git add\` e use \`git revert --continue\`.`);
  }
  if (!changed(tree, m.files).length) return fail(r, statusText(r), 'Desfazer esse commit não mudaria nada: o conteúdo atual já não tem o que ele trouxe.');
  const made = commit({ ...next, merging: null }, ['-m', message], now, true);
  return { ...made, note: `O commit \`${id}\` continua no histórico, e um novo faz o contrário dele. Por isso é seguro para o que já foi enviado: ninguém perde commits.` };
};

function clone(r: Repo, args: string[]): Reply {
  if (r.cloned) return fail(r, `fatal: destination path already exists and is not an empty directory.`, 'Você já tem a cópia deste repositório. Para buscar novidades, use `git fetch` ou `git pull`.');
  if (args[0]?.startsWith('-')) return UNKNOWN_OPTION(r, 'clone', args[0]);
  if (!args[0]) return fail(r, 'fatal: You must specify a repository to clone.', `Diga o endereço: \`git clone ${r.url}\`.`);
  if (args[0].replace(/\.git$|\/$/, '') !== r.url.replace(/\.git$/, '')) return fail(r, `fatal: repository '${args[0]}' not found`, `Este treino não usa a internet. O único endereço que existe aqui é \`${r.url}\`.`);
  const id = r.remote.branches.main!;
  const { files } = r.commits[id]!;
  const dir = r.url.split('/').at(-1)!.replace(/\.git$/, '');
  return done({ ...r, cloned: true, files, index: files, branches: { main: id }, head: 'main', tracking: { ...r.remote.branches }, upstream: ['main'] }, `Cloning into '${dir}'...\nReceiving objects: 100%, done.`, `Você recebeu os arquivos **e** todo o histórico: ${plural(reach(r, id).size, 'commit', 'commits')}. O remoto ganhou o apelido \`origin\`, e o terminal já está na pasta do projeto.`);
}

function news(r: Repo): { repo: Repo; lines: string[] } {
  const lines = Object.entries(r.remote.branches).filter(([b, id]) => r.tracking[b] !== id).sort().map(([b, id]) => {
    const old = r.tracking[b];
    return old ? `   ${old}..${id}  ${b.padEnd(10)} -> origin/${b}` : ` * [new branch]      ${b.padEnd(10)} -> origin/${b}`;
  });
  return { repo: { ...r, tracking: { ...r.tracking, ...r.remote.branches } }, lines };
}

function remoteArgs(r: Repo, cmd: string, args: string[]): { branch?: string } | Reply {
  const [remote, name, more] = args;
  if (remote && remote !== 'origin') return fail(r, `fatal: '${remote}' does not appear to be a git repository`, `O remoto deste repositório se chama \`origin\`. ${has(r.branches, remote) || has(r.remote.branches, remote) ? `Faltou o apelido antes da branch: \`git ${cmd} origin ${remote}\`.` : ''}`.trim());
  if (more) return fail(r, 'fatal: argumentos demais para este treino', `Use \`git ${cmd} origin nome-da-branch\`.`);
  return { branch: name };
}

function fetchCmd(r: Repo, args: string[]): Reply {
  const bad = args.find((a) => a.startsWith('-') && a !== '--all');
  if (bad) return UNKNOWN_OPTION(r, 'fetch', bad);
  const a = remoteArgs(r, 'fetch', args.filter((x) => x !== '--all'));
  if ('ok' in a) return a;
  if (a.branch && !has(r.remote.branches, a.branch)) return fail(r, `fatal: couldn't find remote ref ${a.branch}`, `O remoto não tem a branch \`${a.branch}\`.`);
  const { repo, lines } = news(r);
  if (!lines.length) return done(r, '', 'Nada novo no remoto.');
  return done(repo, [`From ${r.url.replace(/\.git$/, '')}`, ...lines].join('\n'), 'As branches `origin/` avançaram. Seus arquivos e a sua branch continuam iguais. Para integrar, use `git merge` ou `git pull`.');
}

const pull: Run = (r, args, now) => {
  const bad = args.find((a) => a.startsWith('-') && a !== '--no-rebase' && a !== '--no-edit');
  if (bad) return UNKNOWN_OPTION(r, 'pull', bad);
  const a = remoteArgs(r, 'pull', args.filter((x) => !x.startsWith('-')));
  if ('ok' in a) return a;
  if (r.merging) return fail(r, 'error: Pulling is not possible because you have unmerged files.\nfatal: Exiting because of an unresolved conflict.', 'Há uma junção pela metade. Conclua ou desista dela antes.');
  const name = a.branch ?? (r.upstream.includes(r.head) ? r.head : undefined);
  if (!name) return fail(r, `There is no tracking information for the current branch.\nPlease specify which branch you want to merge with.\n\n    git pull <remote> <branch>`, `A \`${r.head}\` ainda não está ligada a uma branch do remoto. Diga qual trazer, como em \`git pull origin main\`, ou envie a sua com \`git push -u origin ${r.head}\`.`);
  if (!has(r.remote.branches, name)) return fail(r, `fatal: couldn't find remote ref ${name}`, `O remoto não tem a branch \`${name}\`.`);
  const { repo, lines } = news(r);
  const id = repo.tracking[name]!;
  const j = join(repo, id, { source: `origin/${name}`, label: id, message: `Merge branch '${name}' of ${r.url.replace(/\.git$/, '')}${r.head === 'main' ? '' : ` into ${r.head}`}` }, now);
  const out = [...(lines.length ? [`From ${r.url.replace(/\.git$/, '')}`, ...lines] : []), j.out].join('\n');
  const split = !isIn(repo, r.branches[r.head]!, id) && !isIn(repo, id, r.branches[r.head]!);
  return { ...j, out, note: `${j.note}${split ? ' No seu computador, se o Git pedir para escolher como juntar linhas divergentes, este é o modo `--no-rebase`.' : ''}` };
};

function push(r: Repo, args: string[]): Reply {
  const link = args.some((a) => a === '-u' || a === '--set-upstream');
  if (args.some((a) => a === '--force' || a === '-f' || a === '--force-with-lease')) return fail(r, 'error: envio forçado não disponível neste treino', 'O envio forçado substitui o histórico do remoto e pode apagar o trabalho de outra pessoa. Traga as novidades com `git pull` e envie de novo.');
  const rest = args.filter((a) => a !== '-u' && a !== '--set-upstream');
  const bad = rest.find((a) => a.startsWith('-'));
  if (bad) return UNKNOWN_OPTION(r, 'push', bad);
  const a = remoteArgs(r, 'push', rest);
  if ('ok' in a) return a;
  if (!a.branch && !r.upstream.includes(r.head)) return fail(r, `fatal: The current branch ${r.head} has no upstream branch.\nTo push the current branch and set the remote as upstream, use\n\n    git push --set-upstream origin ${r.head}`, `O remoto ainda não conhece a \`${r.head}\`. No primeiro envio, use \`git push -u origin ${r.head}\`. Depois, basta \`git push\`.`);
  const name = a.branch ?? r.head;
  if (!has(r.branches, name)) return fail(r, `error: src refspec ${name} does not match any\nerror: failed to push some refs to '${r.url}'`, `Não há branch local chamada \`${name}\`.`);
  const [mine, theirs] = [r.branches[name]!, r.remote.branches[name]];
  const upstream = link && !r.upstream.includes(name) ? [...r.upstream, name] : r.upstream;
  const linked = link ? `\nbranch '${name}' set up to track 'origin/${name}'.` : '';
  if (mine === theirs) return done({ ...r, upstream, tracking: { ...r.tracking, [name]: mine } }, `Everything up-to-date${linked}`, situation(r).staged.length + situation(r).unstaged.length ? 'Não há commit novo para enviar. O push leva commits, não arquivos: faça o commit das suas mudanças primeiro.' : 'O remoto já tem todos os commits desta branch.');
  if (r.remote.protected.includes(name)) return fail(r, `remote: error: GH006: Protected branch update failed for refs/heads/${name}.\nremote: error: Changes must be made through a pull request.\nTo ${r.url}\n ! [remote rejected] ${name} -> ${name} (protected branch hook declined)\nerror: failed to push some refs to '${r.url}'`, `A \`${name}\` está protegida: a mudança precisa passar por um pull request. Crie uma branch com o seu trabalho, envie-a e abra o pull request no GitHub simulado.`);
  if (theirs && !isIn(r, theirs, mine)) {
    const known = r.tracking[name] === theirs;
    return fail(r, `To ${r.url}\n ! [rejected]        ${name} -> ${name} (${known ? 'non-fast-forward' : 'fetch first'})\nerror: failed to push some refs to '${r.url}'\nhint: Updates were rejected because ${known ? 'the tip of your current branch is behind\nhint: its remote counterpart.' : 'the remote contains work that you do not\nhint: have locally.'} If you want to integrate the remote changes,\nhint: use 'git pull' before pushing again.`, 'O remoto tem commits que você ainda não tem. Aceitar o seu envio apagaria o trabalho de outra pessoa. Traga as novidades com `git pull` e envie de novo.');
  }
  const repo: Repo = { ...r, upstream, tracking: { ...r.tracking, [name]: mine }, remote: { ...r.remote, branches: { ...r.remote.branches, [name]: mine } } };
  const sent = theirs ? missing(r, mine, theirs).length : 0;
  return done(repo, `To ${r.url}\n${theirs ? `   ${theirs}..${mine}  ${name} -> ${name}` : ` * [new branch]      ${name} -> ${name}`}${linked}`, theirs ? `${plural(sent, 'commit enviado', 'commits enviados')}. A \`origin/${name}\` alcançou a sua.` : `A branch \`${name}\` agora existe no remoto.${name === 'main' ? '' : ' Para propor a entrada dela na principal, abra um pull request no GitHub simulado.'}`);
}

const HANDLERS: Record<string, Run> = {
  status, diff: diffCmd, log, add, commit, restore, revert, branch, merge, clone, fetch: fetchCmd, pull, push,
  switch: (r, a) => switchTo(r, a, 'switch'),
  checkout: (r, a) => switchTo(r, a, 'checkout'),
};
/** Só consultam, então não esbarram nos limites. */
const HELP = COMMANDS.map((c) => `${c.use.padEnd(28)} ${c.text.replace(/`/g, '')}`).join('\n');

export function run(r: Repo, line: string, now: Date, force = false): Reply {
  const w = words(line);
  if (typeof w === 'string') return fail(r, '', w);
  const [first, name, ...args] = w;
  if (!first) return done(r, '');
  if (first === 'ls') {
    const all = name === '-a';
    const dir = name && !all ? `${name.replace(/\/$/, '')}/` : '';
    const inside = Object.keys(r.files).filter((p) => p.startsWith(dir)).map((p) => p.slice(dir.length));
    if (dir && !inside.length) return has(r.files, name!) ? done(r, name!) : fail(r, `ls: cannot access '${name}': No such file or directory`, `Não há pasta chamada \`${name}\`.`);
    const list = [...new Set(inside.map((p) => (p.includes('/') ? `${p.split('/')[0]}/` : p)))].filter((p) => all || !p.startsWith('.')).sort();
    return done(r, list.join('\n'), list.length ? '' : 'A pasta está vazia.');
  }
  if (first === 'cat') {
    if (!name) return fail(r, '', 'Diga qual arquivo mostrar: `cat README.md`.');
    return has(r.files, name) ? done(r, r.files[name]!.replace(/\n$/, '')) : fail(r, `cat: ${name}: No such file or directory`, `Não há arquivo chamado \`${name}\`. Veja os nomes com \`ls\`.`);
  }
  if (first === 'cd') return done(r, '', 'O terminal já está na pasta do projeto, e este treino não sai dela.');
  if (first !== 'git') {
    if (HANDLERS[first] || distance(first, 'git') <= 2 && name && HERE.includes(name)) return fail(r, `${first}: command not found`, `Os comandos do Git começam com \`git\`: \`git ${HANDLERS[first] ? first : name}\`.`);
    return fail(r, `${first}: command not found`, 'Este terminal entende `git`, `ls` e `cat`. Para mudar um arquivo, use o editor. Digite `git help` para ver os comandos.');
  }
  if (!name || name === 'help' || name === '--help') return done(r, HELP, 'Estes são os comandos deste treino. O Git tem muitos outros.');
  if (name === '--version' || name === '-v') return done(r, 'git version simulada', 'Isto é uma simulação do Git, feita para treinar.');
  const handler = has(HANDLERS, name) ? HANDLERS[name] : undefined;
  if (!handler) {
    if (ELSEWHERE.includes(name)) return fail(r, `git ${name}: fora deste treino`, `O comando \`git ${name}\` existe no Git, mas não neste treino. Nada mudou no repositório.`);
    const near = nearest(name, [...HERE, ...ELSEWHERE]);
    return fail(r, `git: '${name}' is not a git command. See 'git --help'.${near ? `\n\nThe most similar command is\n\t${near}` : ''}`, `O comando \`git ${name}\` não existe.${near ? ` Você quis dizer \`git ${near}\`?` : ' Digite `git help` para ver os comandos.'}`);
  }
  if (!r.cloned && name !== 'clone') return fail(r, 'fatal: not a git repository (or any of the parent directories): .git', `Você ainda não tem a cópia do repositório. Comece com \`git clone ${r.url}\`.`);
  const reply = handler(r, args, now, force);
  const full = reply.repo !== r && Object.keys(reply.repo.commits).length > Object.keys(r.commits).length ? overLimit(reply.repo) : null;
  return full ? fail(r, '', `${full} O comando não foi executado, e nada foi apagado. Para continuar praticando, recomece o repositório.`) : reply;
}
