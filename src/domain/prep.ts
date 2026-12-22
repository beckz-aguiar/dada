// Trilha de preparo: a ordem de estudo para uma vaga, com o motivo de cada etapa.
import type { Level } from './content';
import { weightOf, type Job, type Role, type Topic } from './interview';

export type Practice = NonNullable<Topic['practice']>;
/** Desafios resolvidos que bastam para a etapa contar como praticada. */
export const PRACTICE_GOAL = 3;
/** Estimativa em minutos. Serve para dividir o tempo, não para cobrar. */
const MINUTES = { lesson: 15, practice: 20, summary: 10 } as const;
export const MINUTES_A_DAY = 60;

export type PrepItem = { done: boolean } & (
  | { kind: 'lesson'; id: string; dismissed: boolean }
  | { kind: 'practice'; id: Practice; solved: number }
  | { kind: 'summary'; id: string }
);

export interface PrepStep {
  topic: Topic;
  /** Quem já usa com segurança recebe só uma revisão curta. */
  review: boolean;
  reason: string;
  items: PrepItem[];
  done: boolean;
  /** Minutos que faltam. */
  minutes: number;
}

export interface Known {
  level: (lessonId: string) => Level | undefined;
  lesson: (lessonId: string) => 'done' | 'dismissed' | null;
  solved: (practice: Practice) => number;
  read: string[];
}

const SECURE = 3;
/** Quem não informou entra como quem conhece a ideia. */
const ratingOf = (job: Job, topic: string) => job.topics[topic] ?? 1;
/** Assunto que a pessoa acrescentou vale como importante: a vaga dela pede. */
const importance = (job: Job, role: Role, topic: string) => weightOf(role, job.seniority, topic) || 2;

const WEIGHT_TEXT = ['', 'Complementa o que a vaga pede', 'É importante nesta vaga', 'É central nesta vaga'];
const RATING_TEXT = ['você nunca viu', 'você conhece a ideia', 'você já usou com ajuda'];

/** Lições que servem à senioridade e ao que a pessoa já sabe. */
export function lessonsFor(topic: Topic, job: Job, known: Pick<Known, 'level'>): string[] {
  const rating = ratingOf(job, topic.id);
  const fit = topic.lessons.filter((id) => {
    const level = known.level(id);
    return !(level === 'avancado' && job.seniority === 'junior') && !(level === 'iniciante' && rating >= 2);
  });
  return fit.length ? fit : topic.lessons;
}

function itemsFor(topic: Topic, job: Job, known: Known): PrepItem[] {
  const lessons = lessonsFor(topic, job, known).map((id): PrepItem => {
    const state = known.lesson(id);
    return { kind: 'lesson', id, dismissed: state === 'dismissed', done: state !== null };
  });
  const solved = topic.practice ? known.solved(topic.practice) : 0;
  const practice: PrepItem[] = topic.practice ? [{ kind: 'practice', id: topic.practice, solved, done: solved >= PRACTICE_GOAL }] : [];
  const summary: PrepItem[] = topic.summary ? [{ kind: 'summary', id: topic.id, done: known.read.includes(topic.id) }] : [];
  if (ratingOf(job, topic.id) < SECURE) return [...lessons, ...summary, ...practice];
  return [...practice, ...summary, ...lessons.slice(-1)].slice(0, 1);
}

/** Etapas na ordem de estudo: o que mais pesa e menos se sabe primeiro, com a base antes do que depende dela. */
export function buildPrep(job: Job, role: Role, topics: Topic[], known: Known): PrepStep[] {
  const byId = new Map(topics.map((t) => [t.id, t]));
  const asked = topics.filter((t) => t.id in job.topics);
  const secure = (id: string) => ratingOf(job, id) >= SECURE;
  const score = (t: Topic) => importance(job, role, t.id) * (SECURE - ratingOf(job, t.id));
  /** Bases que a vaga pede e a pessoa ainda não domina. Passa por cima das que a vaga não pede. */
  const bases = (id: string): string[] => byId.get(id)!.needs.flatMap((n) => (!(n in job.topics) ? bases(n) : secure(n) ? [] : [n]));

  const order: string[] = [];
  const visit = (id: string) => {
    if (order.includes(id)) return;
    bases(id).sort((a, b) => score(byId.get(b)!) - score(byId.get(a)!)).forEach(visit);
    order.push(id);
  };
  // A ordenação é estável: empates seguem a ordem do arquivo.
  [...asked].filter((t) => !secure(t.id)).sort((a, b) => score(b) - score(a)).forEach((t) => visit(t.id));
  [...asked].filter((t) => secure(t.id)).sort((a, b) => importance(job, role, b.id) - importance(job, role, a.id)).forEach((t) => order.push(t.id));

  return order.map((id) => {
    const topic = byId.get(id)!;
    const items = itemsFor(topic, job, known);
    const rating = job.topics[id] ?? null;
    const review = secure(id);
    const usual = weightOf(role, job.seniority, id);
    const needed = review ? [] : order.filter((o) => !secure(o) && bases(o).includes(id)).map((o) => byId.get(o)!.title);
    const reason = review
      ? 'Você já usa com segurança. Uma revisão curta basta.'
      : `${usual ? WEIGHT_TEXT[usual] : 'Você marcou que a vaga pede'}, e ${rating === null ? 'você não disse quanto sabe' : RATING_TEXT[rating]}.${needed.length ? ` É base para: ${needed.join('; ')}.` : ''}`;
    return { topic, review, reason, items, done: items.every((i) => i.done), minutes: items.reduce((n, i) => n + (i.done ? 0 : MINUTES[i.kind]), 0) };
  });
}

/** Dias inteiros de um dia a outro, no formato AAAA-MM-DD. */
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/**
 * Se o que falta não cabe até a entrevista, separa o começo da lista, que é o essencial.
 * Sem data, com data passada ou com tempo de sobra, nada vai para `later`.
 */
export function splitByTime(steps: PrepStep[], date: string | null, today: string): { essential: PrepStep[]; later: PrepStep[] } {
  const days = date === null ? -1 : daysBetween(today, date);
  const room = Math.max(1, days) * MINUTES_A_DAY;
  if (days < 0 || steps.reduce((n, s) => n + s.minutes, 0) <= room) return { essential: steps, later: [] };
  let used = 0;
  let cut = 0;
  for (const s of steps) {
    // A etapa que ultrapassa o tempo ainda entra: dá para começá-la, e o tempo não fica vazio.
    if (used >= room) break;
    used += s.minutes;
    cut++;
  }
  return { essential: steps.slice(0, cut), later: steps.slice(cut) };
}

/** Vaga que ainda pede preparo: nem arquivada nem com a entrevista já feita. */
export const isActive = (job: Job, today: string) => !job.archived && (job.date === null || job.date >= today);
