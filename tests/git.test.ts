import { describe, expect, it } from 'vitest';
import { bases, chartChallenges, freeStart, missions, pythonChallenges, sqlChallenges } from '../src/content';
import { COMMANDS, run, words, type Reply } from '../src/domain/git/commands';
import { lanes } from '../src/domain/git/graph';
import { disputes, merge3, settle } from '../src/domain/git/lines';
import { approved, begin, freeSchema, missionSchema, play, progress, URL } from '../src/domain/git/mission';
import { colleague, erase, headTree, ignored, LIMITS, mergePull, openPull, ordered, pack, pathProblem, pullable, pullView, reach, situation, unpack, write, type Repo } from '../src/domain/git/repo';
import { emptyData, parseData } from '../src/store/schema';

const now = new Date(2026, 11, 22, 10);
const START = { message: 'Começo', files: { 'README.md': '# Vendas\n', 'metas.txt': 'jan 100\nfev 110\nmar 120\nabr 130\nmai 140\n' } };
const fresh = () => begin(START, now);
/** Congela tudo: qualquer mudança no valor antigo derruba o teste. */
function freeze<T>(v: T): T { if (v && typeof v === 'object' && !Object.isFrozen(v)) { Object.freeze(v); Object.values(v).forEach(freeze); } return v; }
function all(r: Repo, ...lines: string[]): Repo {
  for (const l of lines) { const reply = run(freeze(r), l, now); expect(reply.ok, `${l}\n${reply.out}`).toBe(true); r = reply.repo; }
  return r;
}
const refused = (r: Repo, line: string): Reply => { const reply = run(freeze(r), line, now); expect(reply.ok, line).toBe(false); expect(reply.note).not.toBe(''); return reply; };
const edit = (r: Repo, from: string, to: string) => write(r, 'metas.txt', r.files['metas.txt']!.replace(from, to));

describe('leitor de comandos', () => {
  it('respeita aspas e recusa o que não executa', () => {
    expect(words('git commit -m "Duas palavras"')).toEqual(['git', 'commit', '-m', 'Duas palavras']);
    expect(words('$ git  commit -m “Aspas curvas”')).toEqual(['git', 'commit', '-m', 'Aspas curvas']);
    expect(words("git commit -m ''")).toEqual(['git', 'commit', '-m', '']);
    expect(words('git commit -m "aberta')).toMatch(/fechar as aspas/);
    for (const l of ['git add . && git push', 'cat a > b', 'git log | head']) expect(words(l)).toMatch(/um comando por vez/);
  });
  it.each([
    ['git comit', /não existe\. Você quis dizer `git commit`/],
    ['git psuh', /git push/],
    ['gti status', /começam com `git`/],
    ['commit -m x', /começam com `git`/],
    ['git rebase main', /existe no Git, mas não neste treino/],
    ['git reset --hard', /existe no Git, mas não neste treino/],
    ['git stash', /existe no Git, mas não neste treino/],
    ['git push --force', /apagar o trabalho/],
    ['git commit -am "x"', /git add/],
    ['git commit -m Ajusta metas', /entre aspas/],
    ['git commit', /Não há mudança/],
    ['git switch', /qual branch/],
    ['git switch mian', /Você quis dizer `main`/],
    ['git add metas.txy', /metas\.txt/],
    ['git restore', /qual arquivo/],
    ['git merge', /o que trazer/],
    ['git push main', /apelido antes da branch/],
    ['git revert zzz', /Não encontrei/],
    ['git constructor', /não existe/],
    ['git switch constructor', /Não há branch/],
    ['dir', /entende `git`/],
  ])('%s explica e não muda nada', (line, note) => {
    const r = fresh();
    const reply = refused(r, line);
    expect(reply.note).toMatch(note);
    expect(reply.repo).toBe(r);
  });
  it('consultas não mudam o repositório', () => {
    const r = write(fresh(), 'novo.txt', 'a');
    for (const l of ['git status', 'git diff', 'git log', 'git log --oneline --graph --all', 'git branch -a', 'git help', 'ls', 'ls -a', 'cat README.md', '']) expect(run(freeze(r), l, now).repo).toBe(r);
    for (const c of COMMANDS) expect(run(r, c.use, now).note + run(r, c.use, now).out, c.name).not.toBe('');
  });
  it('separa preparado, alterado e novo na explicação', () => {
    let r = all(edit(fresh(), 'jan 100', 'jan 90'), 'git add metas.txt');
    r = write(write(r, 'README.md', '# Loja'), 'n.txt', 'a');
    expect(situation(r)).toEqual({ conflicts: [], staged: ['metas.txt'], unstaged: ['README.md'], untracked: ['n.txt'] });
    expect(run(r, 'git status', now).note).toBe('Neste momento, preparado para o próximo commit: `metas.txt`; alterado, mas ainda fora do preparo: `README.md`; novo, que o Git ainda não acompanha: `n.txt`.');
  });
});

describe('.gitignore', () => {
  it.each([
    ['*.csv', ['a.csv', 'dados/b.csv'], ['a.csvx', 'csv']],
    ['saida/', ['saida/a', 'x/saida/b'], ['saida', 'saida.txt']],
    ['.env', ['.env', 'x/.env'], ['a.env', '.envio']],
    ['/raiz.txt', ['raiz.txt'], ['x/raiz.txt']],
    ['dados/*.txt', ['dados/a.txt'], ['dados/x/a.txt', 'a.txt']],
    ['# a.csv\n\n', [], ['a.csv', '# a.csv']],
  ])('%s', (rule, yes, no) => {
    const r = write(fresh(), '.gitignore', rule);
    expect(yes.filter((p) => !ignored(r, p))).toEqual([]);
    expect(no.filter((p) => ignored(r, p))).toEqual([]);
  });
});

describe('conflito', () => {
  const clash = () => {
    let r = all(edit(all(fresh(), 'git switch -c nova'), 'mar 120', 'mar 200'), 'git add .', 'git commit -m "A"', 'git switch main');
    r = all(edit(r, 'mar 120', 'mar 125'), 'git add .', 'git commit -m "B"');
    return refused(r, 'git merge nova').repo;
  };
  it('mostra de quem é cada versão e resolve por escolha', () => {
    const text = clash().files['metas.txt']!;
    const [d] = disputes(text);
    expect(d).toMatchObject({ line: 3, end: 7, ours: ['mar 125\n'], theirs: ['mar 200\n'], label: 'nova' });
    expect(settle(text, d!, 'ours')).toContain('fev 110\nmar 125\nabr 130');
    expect(settle(text, d!, 'theirs')).toContain('fev 110\nmar 200\nabr 130');
    expect(settle(text, d!, 'both')).toContain('mar 125\nmar 200\nabr');
  });
  it('avisa das marcas antes de concluir e só segue se confirmar', () => {
    const r = all(clash(), 'git add .');
    const asked = run(r, 'git commit -m "Junta"', now);
    expect(asked.confirm).toMatch(/metas\.txt .*linha 3/);
    expect(asked.repo).toBe(r);
    const forced = run(r, 'git commit -m "Junta"', now, true);
    expect([forced.ok, forced.repo.merging]).toEqual([true, null]);
    expect(headTree(forced.repo)['metas.txt']).toContain('<<<<<<<');
  });
  it('texto com marca incompleta não quebra a tela', () => {
    expect(disputes('<<<<<<< HEAD\na\n')).toEqual([]);
    expect(disputes('a\n=======\nb\n')).toEqual([]);
  });
  it('junta textos sem quebra no fim', () => {
    expect(merge3('a', 'b', 'c', 'x').text).toBe('<<<<<<< HEAD\nb\n=======\nc\n>>>>>>> x\n');
    expect(merge3('', '', 'c\n', 'x')).toEqual({ text: 'c\n', conflicts: 0 });
  });
});

describe('remoto e GitHub simulado', () => {
  const withBranch = () => all(edit(all(fresh(), 'git switch -c frete'), 'jan 100', 'jan 90'), 'git add .', 'git commit -m "Janeiro"', 'git push -u origin frete');
  it('o pull request muda só o remoto, e o pull traz o resultado', () => {
    let r = withBranch();
    expect(pullable(r)).toEqual(['frete']);
    r = openPull(r, { from: 'frete', to: 'main', title: 'T', body: 'B' });
    expect(pullable(r)).toEqual([]);
    const main = r.branches.main;
    r = mergePull(freeze(r), 1, now)!;
    expect([r.branches.main, r.tracking.main]).toEqual([main, main]);
    expect(r.commits[r.remote.branches.main!]!.parents).toHaveLength(2);
    expect(pullView(r, r.remote.pulls[0]!).commits.map((c) => c.message)).toEqual(['Janeiro']);
    r = all(r, 'git switch main', 'git pull');
    expect(r.files['metas.txt']).toContain('jan 90');
    expect(mergePull(r, 1, now)).toBeNull();
  });
  it('pull request com conflito não junta', () => {
    let r = openPull(withBranch(), { from: 'frete', to: 'main', title: 'T', body: 'B' });
    r = colleague(r, { author: 'Ana', message: 'x', edit: [{ file: 'metas.txt', find: 'jan 100', to: 'jan 1' }] }, now);
    expect(pullView(r, r.remote.pulls[0]!).conflicts).toEqual(['metas.txt']);
    expect(mergePull(r, 1, now)).toBeNull();
  });
  it('branch protegida recusa o envio direto', () => {
    let r = begin({ ...START, protected: ['main'] }, now);
    r = all(edit(r, 'jan 100', 'jan 90'), 'git add .', 'git commit -m "x"');
    const reply = refused(r, 'git push');
    expect(reply.note).toMatch(/pull request/);
    expect(reply.repo).toBe(r);
  });
  it('a mudança do colega só aparece depois do fetch', () => {
    const r = colleague(fresh(), { author: 'Ana', message: 'x', write: { 'a.txt': 'a' } }, now);
    expect(run(r, 'git log --all --oneline', now).out).not.toContain(' x');
    const id = r.remote.branches.main!;
    expect(run(r, `git revert ${id}`, now).note).toMatch(/Não encontrei/);
    const f = all(r, 'git fetch');
    expect([f.files, f.branches]).toEqual([r.files, r.branches]);
    expect(run(f, 'git log --all --oneline', now).out).toContain('(origin/main) x');
  });
  it('mudança de colega em trecho que sumiu entra no fim do arquivo', () => {
    let r = fresh();
    for (let i = 0; i < freeStart.visits.length * 3; i++) r = colleague(r, freeStart.visits[i % freeStart.visits.length]!, now);
    expect(ordered(r, reach(r, r.remote.branches.main!))).toHaveLength(1 + freeStart.visits.length * 3);
  });
});

describe('desenho', () => {
  it('põe a main na primeira coluna e cada linha paralela em outra', () => {
    let r = all(edit(all(fresh(), 'git switch -c a'), 'jan 100', 'jan 1'), 'git add .', 'git commit -m "A"', 'git switch main');
    r = all(edit(r, 'mai 140', 'mai 1'), 'git add .', 'git commit -m "M"');
    r = all(write(all(r, 'git switch -c b'), 'b.txt', 'b'), 'git add .', 'git commit -m "B"', 'git switch main', 'git merge a');
    const list = ordered(r, reach(r, ...Object.values(r.branches))).reverse();
    const at = Object.fromEntries(lanes(list, [r.branches.main!, r.branches.a!, r.branches.b!]).map((x) => [x.commit.message.split('\n')[0], x.lane]));
    expect(at).toMatchObject({ 'Começo': 0, M: 0, "Merge branch 'a'": 0 });
    expect(new Set([at.A, at.B, 0]).size).toBe(3);
  });
});

describe('gravação e limites', () => {
  it('o repositório volta igual depois de gravado, também no meio de um conflito', () => {
    let r = all(edit(all(fresh(), 'git switch -c x'), 'jan 100', 'jan 1'), 'git add .', 'git commit -m "x"', 'git push -u origin x', 'git switch main');
    r = all(edit(openPull(r, { from: 'x', to: 'main', title: 'T', body: '' }), 'jan 100', 'jan 2'), 'git add .', 'git commit -m "m"');
    r = write(refused(r, 'git merge x').repo, 'novo.txt', 'a');
    expect(r.merging).not.toBeNull();
    const data = { ...emptyData(now), repo: pack(r) };
    const back = parseData(JSON.stringify(data), now)!;
    expect(unpack(back.repo!)).toEqual(r);
    expect(Object.keys(unpack(back.repo!).commits)).toEqual(Object.keys(r.commits));
  });
  it('avisa no limite de commits sem apagar nada', () => {
    let r = fresh();
    for (let i = 1; i < LIMITS.commits; i++) r = run(run(write(r, 'n.txt', String(i)), 'git add .', now).repo, `git commit -m "${i}"`, now).repo;
    expect(Object.keys(r.commits)).toHaveLength(LIMITS.commits);
    expect(ordered(r, reach(r, r.branches.main!)).map((c) => c.message).slice(1, 4)).toEqual(['1', '2', '3']);
    r = run(write(r, 'n.txt', 'fim'), 'git add .', now).repo;
    const reply = refused(r, 'git commit -m "a mais"');
    expect(reply.repo).toBe(r);
    expect(reply.note).toMatch(/limite de 200 commits.*nada foi apagado/);
  });
  it('recusa nomes de arquivo que não servem', () => {
    const r = write(fresh(), 'dados/a.csv', '1');
    for (const p of ['', '../x', '/x', 'a//b', 'a/', '.git/config', 'com espaço', 'README.md', 'dados', 'README.md/x', '<b>']) expect(pathProblem(r, p), p).not.toBeNull();
    for (const p of ['.gitignore', 'dados/metas-2026.csv', 'relatório.md']) expect(pathProblem(r, p), p).toBeNull();
    expect(erase(r, 'README.md').files).not.toHaveProperty('README.md');
  });
});

describe('missões', () => {
  it('têm forma válida, quatro por nível e ids únicos entre todos os treinos', () => {
    for (const m of missions) expect(missionSchema.safeParse(m).error?.message, m.id).toBeUndefined();
    expect(freeSchema.safeParse(freeStart).error?.message).toBeUndefined();
    expect([1, 2, 3].map((l) => missions.filter((m) => m.level === l).length)).toEqual([4, 4, 4]);
    expect(missions.map((m) => m.level)).toEqual([...missions.map((m) => m.level)].sort());
    const ids = [...missions, ...bases.flatMap((b) => [...sqlChallenges(b.id), ...chartChallenges(b.id), ...pythonChallenges(b.id)])].map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it.each(missions.map((m) => [m.id, m] as const))('%s: a solução cumpre tudo, e o começo não', (_id, m) => {
    let r = begin(m.start, now);
    expect(progress(r, m, false)).toContain(false);
    let answered = false;
    for (const [i, s] of m.solution.entries()) {
      if (typeof s.do === 'object' && 'merge' in s.do) expect(approved(r, m, r.remote.pulls.find((p) => p.n === (s.do as { merge: number }).merge)!), 'revisão').toBe(true);
      const before = progress(r, m, answered);
      expect(before.every(Boolean), `sobra o passo ${i + 1}`).toBe(false);
      const p = play(freeze(r), s.do, now);
      expect(p.reply?.note ?? 'x').not.toBe('');
      if (p.reply && !p.reply.ok) expect(s.why, `${s.do}: ${p.reply.out}`).toMatch(/recusado|conflito/);
      if (p.answer) answered = p.answer === m.question?.correct;
      r = p.repo;
    }
    expect(progress(r, m, answered)).toEqual(m.goals.map(() => true));
  });
  const get = (id: string) => missions.find((m) => m.id === id)!;
  const solve = (id: string, ...steps: Parameters<typeof play>[1][]) => { const m = get(id); let r = begin(m.start, now); for (const s of steps) r = play(r, s, now).repo; return progress(r, m, false); };
  it('outro caminho também vale', () => {
    expect(solve('git-reverter-publicado', { edit: 'receita.sql', find: 'ROUND(SUM(valor) / 1000)', to: 'SUM(valor)' }, 'git add .', 'git commit -m "Corrige"', 'git push')).toEqual([true, true, true]);
    expect(solve('git-envio-recusado', 'git fetch', 'git merge origin/main', 'git push')).toEqual([true, true, true]);
    expect(solve('git-branch-e-merge', 'git branch ticket-medio', 'git checkout ticket-medio', { edit: 'receita.sql', find: 'SUM(valor) AS receita', to: 'SUM(valor) AS receita,\n  AVG(valor) AS ticket_medio' }, 'git add .', 'git commit -m "x"', 'git checkout main', 'git merge --no-ff ticket-medio')).toEqual([true, true, true]);
    expect(solve('git-ignorar-base', { write: '.gitignore', text: 'clientes.csv' }, 'git add .gitignore limpeza.py', 'git commit -m "x"')).toEqual([true, true, true]);
  });
  it('enganos comuns não passam', () => {
    expect(solve('git-duas-mudancas', 'git add .', 'git commit -m "tudo"')).toEqual([false, false, true]);
    expect(solve('git-ignorar-base', 'git add .', 'git commit -m "tudo"')).toEqual([false, false, true]);
    expect(solve('git-senha-enviada', { delete: 'acesso.env' }, 'git add .', 'git commit -m "x"', 'git push')).toEqual([true, false, false]);
    expect(solve('git-conflito-de-regra', 'git pull origin main', 'git add .', 'git commit -m "x"', 'git push')).toEqual([false, false, false]);
    expect(solve('git-revisao-pede-mudanca', { merge: 1 })).toEqual([false, true, false]);
  });
  it('a revisão só aprova depois do novo envio', () => {
    const m = get('git-revisao-pede-mudanca');
    let r = begin(m.start, now);
    const pull = () => r.remote.pulls[0]!;
    r = play(r, m.solution[0]!.do, now).repo;
    r = all(r, 'git add .', 'git commit -m "x"');
    expect(approved(r, m, pull())).toBe(false);
    r = all(r, 'git push');
    expect(approved(r, m, pull())).toBe(true);
  });
  it('o endereço do enunciado é o que o simulador conhece', () => {
    expect(get('git-primeiro-commit').ask).toContain(URL);
  });
});
