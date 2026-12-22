// Simulação de entrevista: perguntas, montagem, andamento e relatório.
import { z } from 'zod';
import type { Answer, SimItem, Simulation } from './simulation-data';
import { weightOf, type Job, type Role, type Seniority } from './interview';

export type { Answer, SimItem, Simulation };

const text = z.string().trim().min(1);
const seniority = z.enum(['junior', 'pleno', 'senior']);
const ids = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)+$/);

/** Ponto observável de uma boa resposta. `from` diz a partir de qual senioridade ele é esperado. */
const pointSchema = z.union([text, z.strictObject({ text, from: z.enum(['pleno', 'senior']) })]);
const promptShape = {
  ask: text,
  /** Fato novo revelado junto com a pergunta. */
  info: text.optional(),
  hint: text,
  /** Tempo de referência. */
  minutes: z.number().min(1).max(10),
  points: z.array(pointSchema).min(2).max(5),
  example: text,
  slips: z.array(text).min(1).max(3),
};
export const promptSchema = z.strictObject(promptShape);

export const questionSchema = z.strictObject({
  /** Nunca muda depois de publicado: as simulações guardadas apontam para ele. */
  id: ids,
  round: z.enum(['conversa', 'conceitos']),
  /** Só em conceitos. */
  topic: text.optional(),
  /** Sem cargos, serve a todos. */
  roles: z.array(text).min(1).optional(),
  seniorities: z.array(seniority).min(1),
  /** Abre a rodada, como a apresentação. */
  opens: z.literal(true).optional(),
  ...promptShape,
  points: z.array(pointSchema).min(3).max(5),
  /** Continuação que um entrevistador faria depois da resposta. */
  then: promptSchema.optional(),
}).refine((q) => (q.round === 'conceitos') === Boolean(q.topic), 'Conceito precisa de assunto, e conversa não tem');

export const caseSchema = z.strictObject({
  id: ids,
  title: text,
  /** O primeiro é o assunto que aparece no relatório. A vaga precisa pedir todos. */
  topics: z.array(text).min(1),
  roles: z.array(text).min(1).optional(),
  seniorities: z.array(seniority).min(1),
  context: text,
  steps: z.array(promptSchema).min(2).max(4),
});

export const PRACTICE_KINDS = { sql: 'sql', python: 'python', graficos: 'visualizacao' } as const;
export type PracticeKind = keyof typeof PRACTICE_KINDS;
const variants = z.array(promptSchema).min(3);
/** Perguntas feitas depois do desafio, por ambiente. Três bastam para três simulações sem repetir. */
export const practicePromptsSchema = z.strictObject({ sql: variants, python: variants, graficos: variants });

export type Prompt = z.infer<typeof promptSchema>;
export type Point = z.infer<typeof pointSchema>;
export type Question = z.infer<typeof questionSchema>;
export type Case = z.infer<typeof caseSchema>;
export type Round = 'conversa' | 'conceitos' | 'pratica' | 'caso';

export interface Bank {
  questions: Question[];
  cases: Case[];
  prompts: Record<PracticeKind, Prompt[]>;
  challenges: { kind: PracticeKind; id: string; level: 1 | 2 | 3 }[];
}

/** `minutes` é a duração aproximada de cada item, com a continuação. */
export const ROUNDS: { id: Round; title: string; text: string; full: number; alone: number; minutes: number }[] = [
  { id: 'conversa', title: 'Conversa', text: 'Sua trajetória e situações que você viveu', full: 3, alone: 3, minutes: 3 },
  { id: 'conceitos', title: 'Conceitos', text: 'Os assuntos que a vaga pede, com perguntas de continuação', full: 4, alone: 4, minutes: 4 },
  { id: 'pratica', title: 'Prática', text: 'Um desafio corrigido pelo resultado, e a explicação da sua escolha', full: 1, alone: 2, minutes: 12 },
  { id: 'caso', title: 'Caso', text: 'Um problema de negócio em etapas', full: 1, alone: 1, minutes: 10 },
];
export const CHALLENGE_MINUTES = { 1: 8, 2: 10, 3: 15 } as const;

export type Scope = Simulation['scope'];
export const MAX_SIMULATIONS = 20;

const LEVELS: Seniority[] = ['junior', 'pleno', 'senior'];
export const pointText = (p: Point) => (typeof p === 'string' ? p : p.text);
export const isExpected = (p: Point, s: Seniority) => typeof p === 'string' || LEVELS.indexOf(s) >= LEVELS.indexOf(p.from);

const isPractice = (item: Pick<SimItem, 'kind'>): boolean => item.kind in PRACTICE_KINDS;

/** Perguntas abertas de um item, ou nulo se ele não faz mais parte do Dada. */
export function promptsOf(bank: Bank, item: Pick<SimItem, 'kind' | 'id' | 'variant'>): Prompt[] | null {
  if (item.kind === 'caso') return bank.cases.find((c) => c.id === item.id)?.steps ?? null;
  if (item.kind === 'pergunta') {
    const q = bank.questions.find((x) => x.id === item.id);
    return q ? [q, ...(q.then ? [q.then] : [])] : null;
  }
  return bank.challenges.some((c) => c.id === item.id) ? [bank.prompts[item.kind][item.variant] ?? bank.prompts[item.kind][0]!] : null;
}

/** Desafios que a vaga permite. */
export const practiceFor = (job: Pick<Job, 'topics'>): PracticeKind[] =>
  (Object.keys(PRACTICE_KINDS) as PracticeKind[]).filter((k) => PRACTICE_KINDS[k] in job.topics);

const touched = (i: SimItem) => i.solved !== null || i.answers.some((a) => a.answered);
export const hasAnswers = (s: Simulation) => s.items.some(touched);

/** A partir de que parte dos pontos um assunto é considerado firme. */
const FIRM = 0.7;
const weakPoints = (covered: number, total: number) => total > 0 && covered / total < FIRM;
const isWeak = (i: SimItem) => {
  const done = i.answers.filter((a) => a.reviewed);
  return i.solved === false || weakPoints(done.reduce((n, a) => n + a.covered, 0), done.reduce((n, a) => n + a.total, 0));
};

const blank = (): Answer => ({ text: '', spoken: false, unknown: false, answered: false, reviewed: false, points: [], covered: 0, total: 0, seconds: 0 });

export interface BuildInput {
  id: string; job: Job; role: Role; bank: Bank;
  /** Todas as vagas: uma pergunta vista em outra vaga também já foi vista. */
  jobs: Job[];
  /** Desafios já resolvidos nos treinos. */
  solved: (id: string) => boolean;
  scope: Scope; guided: boolean; clock: boolean; now: Date; random: () => number;
}

export function buildSimulation({ id, job, role, bank, jobs, solved, scope, guided, clock, now, random }: BuildInput): Simulation {
  /** Última vez em que cada item foi respondido. */
  const last = new Map<string, { at: string; weak: boolean }>();
  const used: Partial<Record<string, number>> = {};
  for (const s of jobs.flatMap((j) => j.simulations).sort((a, b) => a.at.localeCompare(b.at))) {
    for (const i of s.items.filter(touched)) {
      last.set(i.id, { at: s.at, weak: isWeak(i) });
      if (isPractice(i)) used[i.kind] = (used[i.kind] ?? 0) + 1;
    }
  }
  const tier = (x: string) => { const l = last.get(x); return !l ? 0 : l.weak ? 1 : 2; };
  const seenAt = (x: string) => last.get(x)?.at ?? '';
  const importance = (topic: string) => weightOf(role, job.seniority, topic) || 2;
  const fits = (q: { roles?: string[]; seniorities: Seniority[] }) => (!q.roles || q.roles.includes(job.role)) && q.seniorities.includes(job.seniority);

  /** Primeiro as novas; depois as marcadas para reforçar; por fim, as vistas há mais tempo. */
  const pick = <T extends { id: string }>(from: T[], count: number, score: (x: T, chosen: T[]) => number): T[] => {
    const chosen: T[] = [];
    while (chosen.length < count) {
      const left = from.filter((x) => !chosen.includes(x));
      if (left.length === 0) break;
      const best = Math.min(...left.map((x) => tier(x.id)));
      const pool = left.filter((x) => tier(x.id) === best).map((x) => ({ x, at: seenAt(x.id), score: score(x, chosen) }));
      pool.sort((a, b) => a.at.localeCompare(b.at) || b.score - a.score);
      chosen.push(pool[0]!.x);
    }
    return chosen;
  };

  const make = (kind: SimItem['kind'], round: Round, itemId: string, topic: string | null, variant = 0): SimItem => ({
    kind, round, id: itemId, topic, variant, solved: null, work: [], seen: false, seconds: 0,
    answers: promptsOf(bank, { kind, id: itemId, variant })!.map(blank),
  });
  const rounds: Record<Round, (count: number) => SimItem[]> = {
    conversa: (n) => pick(bank.questions.filter((q) => q.round === 'conversa' && fits(q)), n, (q) => (q.opens ? 2 : random()))
      .sort((a, b) => Number(b.opens ?? false) - Number(a.opens ?? false)).map((q) => make('pergunta', 'conversa', q.id, null)),
    conceitos: (n) => pick(bank.questions.filter((q) => q.topic && q.topic in job.topics && fits(q)), n,
      // Espalha pelos assuntos, com mais chance para o que pesa mais.
      (q, chosen) => (importance(q.topic!) / (1 + 3 * chosen.filter((c) => c.topic === q.topic).length)) * (0.5 + random()))
      .map((q) => make('pergunta', 'conceitos', q.id, q.topic!)),
    pratica: (n) => {
      const kinds = practiceFor(job);
      const chosen: SimItem[] = [];
      const target = LEVELS.indexOf(job.seniority) + 1;
      while (kinds.length > 0 && chosen.length < n) {
        const times = (k: PracticeKind) => (used[k] ?? 0) + chosen.filter((c) => c.kind === k).length;
        const kind = kinds.map((k) => ({ k, score: importance(PRACTICE_KINDS[k]) / (1 + times(k)) })).sort((a, b) => b.score - a.score)[0]!.k;
        const all = bank.challenges.filter((c) => c.kind === kind && !chosen.some((x) => x.id === c.id));
        const near = all.filter((c) => Math.abs(c.level - target) <= 1);
        const next = pick(near.length ? near : all, 1, (c) => (solved(c.id) ? 0 : 10) - 2 * Math.abs(c.level - target) + random())[0];
        if (!next) break;
        chosen.push(make(kind, 'pratica', next.id, PRACTICE_KINDS[kind], times(kind) % bank.prompts[kind].length));
      }
      return chosen;
    },
    caso: (n) => pick(bank.cases.filter((c) => fits(c) && c.topics.every((t) => t in job.topics)), n, random).map((c) => make('caso', 'caso', c.id, c.topics[0]!)),
  };
  return {
    id, at: now.toISOString(), endedAt: null, seniority: job.seniority, scope, guided, clock: clock && !guided, cut: false,
    items: ROUNDS.filter((r) => scope === 'completa' || scope === r.id).flatMap((r) => rounds[r.id](scope === 'completa' ? r.full : r.alone)),
  };
}

export type Step = { item: number; kind: 'solve' } | { item: number; kind: 'solution' } | { item: number; kind: 'ask' | 'review'; part: number };

function stepsOf(s: Simulation, bank: Bank): Step[] {
  const all = s.items.flatMap((item, i): Step[] => {
    const prompts = promptsOf(bank, item);
    if (!prompts) return [];
    const parts = item.answers.slice(0, prompts.length).flatMap((_, part): Step[] => [{ kind: 'ask', item: i, part }, { kind: 'review', item: i, part }]);
    return isPractice(item) ? [{ kind: 'solve', item: i }, { kind: 'solution', item: i }, ...parts] : parts;
  });
  if (s.guided) return all;
  const asking = (x: Step) => x.kind === 'ask' || x.kind === 'solve';
  return [...all.filter(asking), ...all.filter((x) => !asking(x))];
}

function isPending(s: Simulation, step: Step): boolean {
  const item = s.items[step.item]!;
  if (step.kind === 'solve') return !s.cut && item.solved === null;
  if (step.kind === 'solution') return item.solved !== null && !item.seen;
  const a = item.answers[step.part]!;
  if (step.kind === 'review') return a.answered && !a.reviewed;
  // Com orientação, quem não resolveu já viu a solução: não há escolha para explicar.
  return !s.cut && !a.answered && !(s.guided && item.solved === false);
}

/** O que a pessoa faz agora; nulo quando a simulação chegou ao fim. */
export const nextStep = (s: Simulation, bank: Bank): Step | null => stepsOf(s, bank).find((x) => isPending(s, x)) ?? null;

export function progressOf(s: Simulation, bank: Bank): { done: number; total: number } {
  const steps = stepsOf(s, bank);
  const at = steps.findIndex((x) => isPending(s, x));
  return { done: at < 0 ? steps.length : at, total: steps.length };
}
/** Itens que saíram do Dada depois que a simulação começou. */
export const removedFrom = (s: Simulation, bank: Bank) => s.items.filter((i) => !promptsOf(bank, i)).length;

export const patchItem = (s: Simulation, item: number, patch: Partial<SimItem>): Simulation => ({ ...s, items: s.items.map((x, i) => (i === item ? { ...x, ...patch } : x)) });
export const patchAnswer = (s: Simulation, item: number, part: number, patch: Partial<Answer>): Simulation =>
  patchItem(s, item, { answers: s.items[item]!.answers.map((a, i) => (i === part ? { ...a, ...patch } : a)) });

/** Guarda a autoavaliação. "Não sei" não marca pontos. */
export function reviewAnswer(s: Simulation, item: number, part: number, prompt: Prompt, points: number[]): Simulation {
  const expected = prompt.points.flatMap((p, i) => (isExpected(p, s.seniority) ? [i] : []));
  const marked = s.items[item]!.answers[part]!.unknown ? [] : [...points].sort((a, b) => a - b);
  return patchAnswer(s, item, part, { reviewed: true, points: marked, covered: expected.filter((i) => marked.includes(i)).length, total: expected.length });
}

export interface TopicResult {
  /** Nulo na conversa, que não é de um assunto. */
  topic: string | null;
  questions: number;
  /** Avaliado pela pessoa. */
  covered: number;
  total: number;
  /** Corrigido pelo Dada. */
  solved: number;
  tried: number;
  weak: boolean;
  /** Uma pergunta só não basta para concluir. */
  early: boolean;
}

/** Resultado por assunto, só com o que foi respondido, na ordem da simulação. */
export function reportOf(s: Simulation): TopicResult[] {
  const by = new Map<string | null, SimItem[]>();
  for (const i of s.items.filter(touched)) by.set(i.topic, [...(by.get(i.topic) ?? []), i]);
  return [...by].map(([topic, items]) => {
    const answers = items.flatMap((i) => i.answers.filter((a) => a.reviewed));
    const covered = answers.reduce((n, a) => n + a.covered, 0);
    const total = answers.reduce((n, a) => n + a.total, 0);
    const tried = items.filter((i) => i.solved !== null).length;
    const solved = items.filter((i) => i.solved).length;
    return { topic, questions: items.length, covered, total, solved, tried, weak: weakPoints(covered, total) || solved < tried, early: items.length === 1 };
  });
}

/** Assuntos fracos que a pessoa disse dominar, ou tirou do preparo. */
export const toReinforce = (s: Simulation, job: Job): string[] =>
  reportOf(s).flatMap((r) => (r.weak && r.topic && r.topic in job.topics && (job.topics[r.topic] === 3 || job.skipped.includes(r.topic)) ? [r.topic] : []));

/** Encerra com o que foi respondido. Sem nenhuma resposta, não há o que guardar. */
export const cutShort = (s: Simulation): Simulation | null => (hasAnswers(s) ? { ...s, cut: true } : null);
export const isComplete = (s: Simulation) => s.scope === 'completa' && !s.cut;
