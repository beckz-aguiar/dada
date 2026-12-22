// Missões de Git: formato, passos que as montam e resolvem, e objetivos conferidos no repositório.
import { z } from 'zod';
import { run, type Reply } from './commands';
import { colleague, erase, has, isClean, ME, mergePull, newRepo, openPull, ordered, reach, statOf, write, type Files, type Pull, type Repo } from './repo';

const text = z.string().trim().min(1);
const change = z.strictObject({
  author: text,
  branch: text.optional(),
  message: text,
  write: z.record(z.string(), z.string()).optional(),
  edit: z.array(z.strictObject({ file: text, find: text, to: text })).optional(),
  delete: z.array(text).optional(),
});

/** Um comando, uma edição de arquivo, a mudança de um colega ou uma ação no GitHub simulado. */
export const stepSchema = z.union([
  text,
  z.strictObject({ write: text, text: z.string() }),
  z.strictObject({ edit: text, find: text, to: text }),
  z.strictObject({ delete: text }),
  z.strictObject({ colleague: change }),
  z.strictObject({ open: text, title: text, body: text }),
  z.strictObject({ merge: z.number().int().positive() }),
  z.strictObject({ answer: text }),
]);
export type Step = z.infer<typeof stepSchema>;

/** `at`: `pasta`, uma branch local, `origin/x` (o que está de fato no remoto) ou `pull` (a branch do pull request). */
const condition = z.discriminatedUnion('is', [
  z.strictObject({ is: z.literal('file'), at: text, path: text, has: z.array(text).optional(), lacks: z.array(text).optional() }),
  z.strictObject({ is: z.literal('absent'), at: text, path: text }),
  /** Existe um commit da pessoa que mexeu exatamente nestes arquivos. */
  z.strictObject({ is: z.literal('commit'), at: text, only: z.array(text).min(1) }),
  z.strictObject({ is: z.literal('clean') }),
  z.strictObject({ is: z.literal('sync'), branch: text }),
  z.strictObject({ is: z.literal('pull'), state: z.enum(['open', 'merged']) }),
  z.strictObject({ is: z.literal('answer') }),
]);
export type Condition = z.infer<typeof condition>;

const start = z.strictObject({
  files: z.record(z.string(), z.string()),
  message: text,
  author: text.default('Ana'),
  protected: z.array(text).default([]),
  /** Falso quando a missão começa pelo `git clone`. */
  cloned: z.boolean().default(true),
  before: z.array(stepSchema).default([]),
});

export const missionSchema = z.strictObject({
  /** Nunca muda depois de publicado: o progresso aponta para ele. */
  id: z.string().regex(/^git-[a-z0-9-]+$/),
  title: text,
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  ask: text,
  start,
  review: z.strictObject({ author: text, text, ok: text, until: z.array(condition).min(1) }).optional(),
  question: z.strictObject({ ask: text, correct: text, wrong: z.array(text).min(2), why: text }).optional(),
  goals: z.array(z.strictObject({ text, when: z.array(condition).min(1) })).min(1),
  hints: z.array(text).min(1).max(3),
  solution: z.array(z.strictObject({ do: stepSchema, why: text })).min(1),
  why: text,
});
export type Mission = z.infer<typeof missionSchema>;
/** Como está no YAML, antes dos valores padrão. */
export type MissionFile = z.input<typeof missionSchema>;

export const freeSchema = z.strictObject({ start, visits: z.array(change).min(1) });
export type FreeStart = z.input<typeof freeSchema>;

export const URL = 'https://github.exemplo/loja/vendas.git';

export interface Played { repo: Repo; reply?: Reply; answer?: string }

/** Executa um passo. Falha com clareza se ele não couber no estado atual. */
export function play(r: Repo, step: Step, now: Date): Played {
  if (typeof step === 'string') { const reply = run(r, step, now); return { repo: reply.repo, reply }; }
  if ('write' in step) return { repo: write(r, step.write, step.text) };
  if ('edit' in step) {
    const old = r.files[step.edit];
    if (!old?.includes(step.find)) throw new Error(`${step.edit} não contém "${step.find}"`);
    return { repo: write(r, step.edit, old.replace(step.find, () => step.to)) };
  }
  if ('delete' in step) return { repo: erase(r, step.delete) };
  if ('colleague' in step) return { repo: colleague(r, step.colleague, now) };
  if ('open' in step) return { repo: openPull(r, { from: step.open, to: 'main', title: step.title, body: step.body }) };
  if ('merge' in step) {
    const repo = mergePull(r, step.merge, now);
    if (!repo) throw new Error(`o pull request ${step.merge} não pode ser juntado`);
    return { repo };
  }
  return { repo: r, answer: step.answer };
}

export function begin(s: z.input<typeof start>, now: Date): Repo {
  let r = newRepo(URL, s.author ?? 'Ana', s.message, s.files, now);
  if (s.cloned !== false) r = run(r, `git clone ${URL}`, now).repo;
  for (const step of s.before ?? []) r = play(r, step, now).repo;
  return { ...r, remote: { ...r.remote, protected: s.protected ?? [] } };
}

function treeAt(r: Repo, at: string, pull?: Pull): Files | undefined {
  if (at === 'pasta') return r.files;
  const id = at === 'pull' ? pull && r.remote.branches[pull.from] : at.startsWith('origin/') ? r.remote.branches[at.slice(7)] : has(r.branches, at) ? r.branches[at] : undefined;
  return id ? r.commits[id]!.files : undefined;
}
/** Espaços a mais não contam contra ninguém. */
const flat = (t: string) => t.replace(/\s+/g, ' ');

export function holds(r: Repo, c: Condition, o: { answered?: boolean; pull?: Pull } = {}): boolean {
  switch (c.is) {
    case 'file': {
      const t = treeAt(r, c.at, o.pull)?.[c.path];
      return t !== undefined && (c.has ?? []).every((x) => flat(t).includes(flat(x))) && !(c.lacks ?? []).some((x) => flat(t).includes(flat(x)));
    }
    case 'absent': { const t = treeAt(r, c.at, o.pull); return t !== undefined && !has(t, c.path); }
    case 'commit': {
      const tip = c.at.startsWith('origin/') ? r.remote.branches[c.at.slice(7)] : has(r.branches, c.at) ? r.branches[c.at] : undefined;
      if (!tip) return false;
      return ordered(r, reach(r, tip)).some((x) => x.author === ME && x.parents.length === 1 && statOf(r.commits[x.parents[0]!]!.files, x.files).map((s) => s.path).join('\n') === [...c.only].sort().join('\n'));
    }
    case 'clean': return r.cloned && isClean(r);
    case 'sync': return has(r.branches, c.branch) && r.branches[c.branch] === r.remote.branches[c.branch];
    case 'pull': return r.remote.pulls.some((p) => p.state === c.state);
    case 'answer': return o.answered === true;
  }
}

export const approved = (r: Repo, m: Pick<MissionFile, 'review'>, pull: Pull): boolean => !m.review || pull.state === 'merged' || m.review.until.every((c) => holds(r, c, { pull }));

export const progress = (r: Repo, m: Pick<MissionFile, 'goals'>, answered: boolean): boolean[] => m.goals.map((g) => g.when.every((c) => holds(r, c, { answered })));

/** Como o passo aparece na solução. */
export function stepText(s: Step): string {
  if (typeof s === 'string') return s;
  if ('write' in s) return `Escreva em ${s.write}:\n${s.text.trimEnd()}`;
  if ('edit' in s) return `Em ${s.edit}, troque\n${s.find}\npor\n${s.to}`;
  if ('delete' in s) return `Apague o arquivo ${s.delete}`;
  if ('open' in s) return `No GitHub simulado, abra o pull request de ${s.open} para main:\n${s.title}\n${s.body}`;
  if ('merge' in s) return `No GitHub simulado, faça o merge do pull request #${s.merge}`;
  if ('answer' in s) return `Responda: ${s.answer}`;
  return '';
}
