// O simulador contra o Git de verdade. As respostas gravadas vêm de scripts/git-casos.mjs.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { run } from '../src/domain/git/commands';
import { merge3 } from '../src/domain/git/lines';
import { colleague, erase, newRepo, write, type Repo } from '../src/domain/git/repo';

type Step = string | { edit: string; find: string; to: string } | { write: string; text: string } | { delete: string } | { colleague: { edit: string; find: string; to: string }; message: string; branch?: string };
const real: {
  start: Record<string, string>;
  scenes: Record<string, { do: Step; ok?: boolean; out?: string; files?: Record<string, string> }[]>;
  joins: { ours: string; base: string; theirs: string; text: string; conflicts: number }[];
} = JSON.parse(readFileSync('tests/git-casos.json', 'utf8'));

/** Tira o que muda a cada vez: identificadores, progresso e o trecho que o Git repete depois de @@. */
const plain = (text: string) => text
  .replace(/\b[0-9a-f]{40}\b|\b[0-9a-f]{7}\b/g, '#')
  .replace(/^(@@ .*? @@).*$/gm, '$1')
  .replace(/^index .*$/gm, '')
  .replaceAll(', origin/HEAD', '')
  .split('\n').map((l) => l.trimEnd()).filter(Boolean)
  // Detalhes que o simulador não reproduz de propósito.
  .filter((l) => !/^(Auto-merging|hint:|Date:| Date:|remote:|warning:|To have this happen|upstream, see| {2}\(use "git revert --skip|Consider "git|If you wish to set|\s+git branch --set-upstream|See git-pull| {2}remotes\/origin\/HEAD)/.test(l));
/** Com três linhas, o Git aperta o desenho de um jeito que não copiamos: valem a ordem e a coluna de cada commit. */
const graph = (text: string) => plain(text).filter((l) => l.includes('* ')).map((l) => `${l.indexOf('*')} ${l.slice(l.indexOf('#'))}`);
const sorted = (text: string) => plain(text).sort();

describe('junção de textos', () => {
  it('dá o mesmo resultado do Git em 150 casos sorteados', () => {
    const wrong = real.joins.filter((j) => { const m = merge3(j.base, j.ours, j.theirs, 'outra'); return m.text !== j.text || m.conflicts !== j.conflicts; });
    expect(wrong.slice(0, 2).map((j) => ({ ...j, mine: merge3(j.base, j.ours, j.theirs, 'outra').text }))).toEqual([]);
    expect(real.joins.filter((j) => j.conflicts > 0).length).toBeGreaterThan(40);
  });
});

describe.each(Object.entries(real.scenes))('%s', (_name, steps) => {
  it('responde como o Git', () => {
    const wrong: unknown[] = [];
    let now = Date.UTC(2026, 0, 1);
    const tick = () => new Date((now += 60_000));
    let r: Repo = run(newRepo('URL', 'Ana', 'Começo', real.start, tick()), 'git clone URL', tick()).repo;
    for (const s of steps) {
      const d = s.do;
      if (typeof d === 'string') {
        const reply = run(r, d, tick());
        r = reply.repo;
        const view = (ok: boolean, text: string, files: Record<string, string>) => ({ ok, out: d.includes('--graph') ? graph(text) : sorted(text), files: Object.fromEntries(Object.entries(files).map(([p, t]) => [p, plain(t)])) });
        const [mine, git] = [view(reply.ok, reply.out, r.files), view(s.ok!, s.out!, s.files!)];
        if (JSON.stringify(mine) !== JSON.stringify({ ...git, files: Object.fromEntries(Object.keys(mine.files).map((p) => [p, git.files[p]])) }) || Object.keys(mine.files).length !== Object.keys(git.files).length) wrong.push({ do: d, ok: [mine.ok, git.ok], mine: mine.out, git: git.out, files: Object.keys(git.files).filter((p) => String(git.files[p]) !== String(mine.files[p])) });
      } else if ('colleague' in d) r = colleague(r, { author: 'Ana', branch: d.branch, message: d.message, edit: [{ file: d.colleague.edit, find: d.colleague.find, to: d.colleague.to }] }, tick());
      else if ('edit' in d) r = write(r, d.edit, r.files[d.edit]!.replace(d.find, d.to));
      else if ('write' in d) r = write(r, d.write, d.text);
      else r = erase(r, d.delete);
    }
    expect(wrong).toEqual([]);
  });
});
