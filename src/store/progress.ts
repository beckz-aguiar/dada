// Transições de estado puras: recebem os dados e o momento, devolvem dados novos.
import type { Goal, Lesson, Trail } from '../domain/content';
import { skipped } from '../domain/placement';
import * as g from '../domain/gamification';
import { newMemory, review, type Grade } from '../domain/srs';
import type { Data } from './schema';

export interface Outcome {
  xp: number;
  achievements: string[];
  streak: number;
  streakGrew: boolean;
  /** O teto diário de XP de treino segurou parte do ganho. */
  capped?: boolean;
}

export function isUnlocked(d: Data, trail: Trail, index: number): boolean {
  if (index === 0 || d.settings.unlockAll || trail.id in d.completed) return true;
  const { id } = trail.lessons[index]!;
  // Lição antes de outra já feita também abre: ela pode ter entrado na trilha depois.
  return d.opened.includes(id) || trail.lessons.slice(index - 1).some((l) => l.id in d.lessons) || trail.lessons[index - 1]!.id in dismissed(d, trail);
}

/** Lições dispensadas pelo ponto de partida, por id. */
export const dismissed = (d: Data, trail: Trail): Record<string, Lesson> =>
  Object.fromEntries(skipped(trail, d.placements[trail.id]?.lesson, d.lessons).map((l) => [l.id, l]));

/** Lições que faltam: nem concluídas nem dispensadas. */
export const pending = (d: Data, trail: Trail): Lesson[] => {
  const out = dismissed(d, trail);
  return trail.lessons.filter((l) => !(l.id in d.lessons) && !(l.id in out));
};

export const doneIn = (d: Data, trail: Trail) => trail.lessons.filter((l) => l.id in d.lessons).length;
/** Total sem as dispensadas. */
export const countIn = (d: Data, trail: Trail) => doneIn(d, trail) + pending(d, trail).length;
export const trailDone = (d: Data, trail: Trail) => trail.id in d.completed || pending(d, trail).length === 0;

export type TrailStatus = 'nova' | 'andamento' | 'concluida';
export const trailStatus = (d: Data, trail: Trail): TrailStatus => (trailDone(d, trail) ? 'concluida' : doneIn(d, trail) > 0 ? 'andamento' : 'nova');

/** Onde a pessoa está: na lição nova mais recente ou, se escolheu depois disso, no ponto de partida. */
export function nextLesson(d: Data, trail: Trail): Lesson | undefined {
  const left = pending(d, trail);
  const last = trail.lessons.filter((l) => l.id in d.lessons).sort((a, b) => d.lessons[a.id]!.firstAt.localeCompare(d.lessons[b.id]!.firstAt)).at(-1);
  const start = d.placements[trail.id];
  const chosen = start && (!last || start.at > d.lessons[last.id]!.firstAt);
  const from = trail.lessons.findIndex((l) => l.id === (chosen ? start.lesson : last?.id));
  return left.find((l) => trail.lessons.indexOf(l) >= from) ?? left[0];
}

function markCompleted(d: Data, trail: Trail, now: Date): Data {
  return trail.id in d.completed || pending(d, trail).length > 0 ? d : { ...d, completed: { ...d.completed, [trail.id]: now.toISOString() } };
}
const open = (d: Data, ids: string[]): Data => ({ ...d, opened: [...new Set([...d.opened, ...ids])] });

/** Define por onde começar. O que vem antes fica aberto e dispensado; nada que estava aberto se fecha. */
export function place(d: Data, trail: Trail, lesson: string, from: Data['placements'][string]['from'], now: Date): Data {
  const ids = trail.lessons.map((l) => l.id);
  const placed = { ...d, placements: { ...d.placements, [trail.id]: { lesson, at: now.toISOString(), from } } };
  return markCompleted(open(placed, ids.slice(0, ids.indexOf(lesson) + 1)), trail, now);
}

/** Última conclusão na trilha, ou vazio. */
const lastIn = (d: Data, trail: Trail) => trail.lessons.map((l) => d.lessons[l.id]?.at ?? '').sort().at(-1)!;

/** Trilhas começadas e não terminadas, da mais recente para a mais antiga. */
export const ongoing = (d: Data, trails: Trail[]) =>
  trails.filter((t) => trailStatus(d, t) === 'andamento').sort((a, b) => lastIn(d, b).localeCompare(lastIn(d, a)));

/** Continua a trilha mexida por último; sem nenhuma, segue o objetivo e depois a ordem do catálogo. */
export function nextTrail(d: Data, trails: Trail[], goals: Goal[]): Trail | undefined {
  const wanted = goals.find((g) => g.id === d.goal)?.trails ?? [];
  return [...ongoing(d, trails), ...wanted.flatMap((id) => trails.filter((t) => t.id === id)), ...trails].find((t) => !trailDone(d, t));
}

/** Primeiro contato conta como "Lembrei" se acertou de primeira e "Esqueci" se errou. */
export function scheduleExercises(d: Data, first: Record<string, boolean>, now: Date): Data {
  const memory = { ...d.memory };
  for (const [key, ok] of Object.entries(first)) {
    memory[key] = review(memory[key] ?? newMemory(now), (ok ? 3 : 1) satisfies Grade, now);
  }
  return { ...d, memory };
}

export function facts(d: Data, trails: Trail[], now: Date): g.Facts {
  return {
    lessons: Object.keys(d.lessons).length,
    perfects: d.perfects,
    trails: trails.filter((t) => trailDone(d, t)).length,
    streak: Math.max(d.streak.best, g.currentStreak(d.streak, now)),
    xp: d.xp,
    reviews: d.reviews,
    cards: d.cards.length,
    maps: d.maps.length,
  };
}

export function award(d: Data, trails: Trail[], now: Date): { data: Data; earned: string[] } {
  const earned = g.newAchievements(facts(d, trails, now), d.achievements);
  if (earned.length === 0) return { data: d, earned };
  const at = now.toISOString();
  return { data: { ...d, achievements: { ...d.achievements, ...Object.fromEntries(earned.map((id) => [id, at])) } }, earned };
}

function gain(d: Data, xp: number, now: Date): Data {
  const day = g.dayKey(now);
  return { ...d, xp: d.xp + xp, streak: g.registerDay(d.streak, now), activity: { ...d.activity, [day]: (d.activity[day] ?? 0) + xp } };
}

export type Finish =
  | { kind: 'lesson'; lessonId: string; first: Record<string, boolean> }
  | { kind: 'challenge'; trailId: string; first: Record<string, boolean> }
  /** Desafio de treino resolvido; `xp` é o do nível. */
  | { kind: 'solve'; id: string; xp: number }
  /** Simulação de entrevista que chegou ao fim; `full` se passou por todas as rodadas. */
  | { kind: 'interview'; full: boolean }
  | { kind: 'practice'; first: Record<string, boolean> }
  | { kind: 'review'; first: Record<string, boolean> }
  | { kind: 'cards'; reviewed: number; due: number };

const FADE = 0.9;
/** Chave da variação: `lição#número`. A agenda de revisão não muda. */
function finishPractice(d: Data, first: Record<string, boolean>, now: Date): { data: Data; xp: number; capped: boolean } {
  const practice = { ...d.practice };
  for (const [key, ok] of Object.entries(first)) {
    const id = key.split('#')[0]!;
    const old = practice[id] ?? { right: 0, wrong: 0 };
    practice[id] = { right: old.right * FADE + (ok ? 1 : 0), wrong: old.wrong * FADE + (ok ? 0 : 1) };
  }
  const day = g.dayKey(now);
  const today = d.practiceXp.day === day ? d.practiceXp.xp : 0;
  const items = Object.keys(first).length;
  const xp = g.practiceXp(items, today);
  return { data: gain({ ...d, practice, practiceXp: { day, xp: today + xp } }, xp, now), xp, capped: xp < Math.min(items, g.PRACTICE_XP) };
}

/** Peso da lição no treino: cresce com os erros recentes e com a memória fraca na revisão. */
export function practiceWeight(d: Data, lesson: Lesson): number {
  const { right, wrong } = d.practice[lesson.id] ?? { right: 0, wrong: 0 };
  const errors = (wrong + 0.5) / (right + wrong + 1);
  const known = lesson.exercises.flatMap((e) => d.memory[`${lesson.id}/${e.id}`] ?? []);
  const weak = known.length ? known.filter((m) => m.stability < 2).length / known.length : 0;
  return 1 + 3 * errors + weak;
}

/** Só a primeira solução, feita sem ver a resposta, vale XP. Repetir conta como atividade. */
function finishSolve(d: Data, id: string, reward: number, now: Date): { data: Data; xp: number; capped?: boolean } {
  const old = d.solved[id];
  const xp = old ? 0 : reward;
  const solved = { ...d.solved, [id]: { at: old?.at ?? now.toISOString(), seen: old?.seen ?? false } };
  return { data: gain({ ...d, solved }, xp, now), xp };
}

/** O valor não depende do resultado: a avaliação é da própria pessoa. */
function finishInterview(d: Data, full: boolean, now: Date): { data: Data; xp: number; capped?: boolean } {
  const day = g.dayKey(now);
  const xp = full && d.interviewDay !== day ? g.INTERVIEW_XP : 0;
  return { data: gain(xp ? { ...d, interviewDay: day } : d, xp, now), xp };
}

/** Registra que a solução foi vista. Depois de resolver, não muda nada. */
export const seeSolution = (d: Data, id: string): Data => (d.solved[id] ? d : { ...d, solved: { ...d.solved, [id]: { at: null, seen: true } } });

export const RECENT_QUERIES = 50;
const queriesOf = (d: Data, baseId: string) => d.queries[baseId] ?? { recent: [], saved: [] };

/** Repetir uma consulta a traz de volta ao topo, sem duplicar. */
export function rememberQuery(d: Data, baseId: string, sql: string, now: Date): Data {
  const q = queriesOf(d, baseId);
  const text = sql.trim();
  if (!text) return d;
  const recent = [{ sql: text, at: now.toISOString() }, ...q.recent.filter((r) => r.sql !== text)].slice(0, RECENT_QUERIES);
  return { ...d, queries: { ...d.queries, [baseId]: { ...q, recent } } };
}

/** Mesmo nome na mesma base substitui a consulta salva. */
export function saveQuery(d: Data, baseId: string, query: { id: string; name: string; sql: string }, now: Date): Data {
  const q = queriesOf(d, baseId);
  const saved = [{ ...query, at: now.toISOString() }, ...q.saved.filter((s) => s.name !== query.name)];
  return { ...d, queries: { ...d.queries, [baseId]: { ...q, saved } } };
}

export function removeQuery(d: Data, baseId: string, id: string): Data {
  const q = queriesOf(d, baseId);
  return { ...d, queries: { ...d.queries, [baseId]: { ...q, saved: q.saved.filter((s) => s.id !== id) } } };
}

export function finish(before: Data, trails: Trail[], f: Finish, now: Date): { data: Data; outcome: Outcome } {
  if (f.kind === 'practice' || f.kind === 'solve' || f.kind === 'interview') {
    const p = f.kind === 'solve' ? finishSolve(before, f.id, f.xp, now) : f.kind === 'interview' ? finishInterview(before, f.full, now) : finishPractice(before, f.first, now);
    const { data, earned } = award(p.data, trails, now);
    return { data, outcome: { xp: p.xp, capped: p.capped, achievements: earned, streak: g.currentStreak(data.streak, now), streakGrew: before.streak.lastDay !== data.streak.lastDay } };
  }
  let d = before;
  let accuracy = 1;
  let items = 0;
  if (f.kind === 'cards') {
    // Só cartão vencido vale XP; estudar adiantado é livre, mas não acumula pontos.
    items = f.due;
    d = { ...d, reviews: d.reviews + f.reviewed };
  } else {
    const results = Object.values(f.first);
    items = results.length;
    accuracy = items ? results.filter(Boolean).length / items : 0;
    d = scheduleExercises(d, f.first, now);
  }
  if (f.kind === 'review') d = { ...d, reviews: d.reviews + items };
  if (f.kind === 'review' || f.kind === 'cards') d = { ...d, energy: g.changeEnergy(d.energy, 1, now) };
  if (f.kind === 'lesson') {
    const old = d.lessons[f.lessonId];
    d = {
      ...d,
      perfects: d.perfects + (accuracy === 1 ? 1 : 0),
      lessons: { ...d.lessons, [f.lessonId]: { times: (old?.times ?? 0) + 1, best: Math.max(old?.best ?? 0, accuracy), at: now.toISOString(), firstAt: old?.firstAt ?? now.toISOString() } },
    };
    const trail = trails.find((t) => t.lessons.some((l) => l.id === f.lessonId));
    if (trail) {
      const at = trail.lessons.findIndex((l) => l.id === f.lessonId);
      d = markCompleted(open(d, trail.lessons.slice(at, at + 2).map((l) => l.id)), trail, now);
    }
  }
  if (f.kind === 'challenge') d = { ...d, challenges: { ...d.challenges, [f.trailId]: Math.max(d.challenges[f.trailId] ?? 0, accuracy) } };

  const xp = g.xpFor(f.kind, accuracy, items);
  d = gain(d, xp, now);
  const { data, earned } = award(d, trails, now);
  const streak = g.currentStreak(data.streak, now);
  return { data, outcome: { xp, achievements: earned, streak, streakGrew: before.streak.lastDay !== data.streak.lastDay } };
}
