// Resumo do que foi estudado em um dia, semana (de segunda a domingo) ou mês.
import type { Step, Trail } from './content';
import { dayKey } from './gamification';
import { skipped } from './placement';
import type { StudyLog } from './study';

export type PeriodKind = 'dia' | 'semana' | 'mes';

export interface History {
  study: StudyLog;
  /** Dia em que o tempo começou a ser registrado. */
  studySince: string;
  activity: Record<string, number>;
  lessons: Record<string, { at: string; firstAt: string }>;
  challenges: Record<string, number>;
  placements: Record<string, { lesson: string }>;
}

export const dateOf = (day: string) => new Date(`${day}T12:00`);
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

export function daysOf(kind: PeriodKind, day: string): string[] {
  const d = dateOf(day);
  if (kind === 'dia') return [day];
  const first = kind === 'semana' ? addDays(d, -((d.getDay() + 6) % 7)) : new Date(d.getFullYear(), d.getMonth(), 1, 12);
  const size = kind === 'semana' ? 7 : new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  return Array.from({ length: size }, (_, i) => dayKey(addDays(first, i)));
}

/** Mesmo dia no período vizinho, sem passar do fim do mês nem de hoje. */
export function shift(kind: PeriodKind, day: string, by: number, today: string): string {
  const d = dateOf(day);
  let next: string;
  if (kind === 'mes') {
    const last = new Date(d.getFullYear(), d.getMonth() + by + 1, 0).getDate();
    next = dayKey(new Date(d.getFullYear(), d.getMonth() + by, Math.min(d.getDate(), last), 12));
  } else next = dayKey(addDays(d, by * (kind === 'semana' ? 7 : 1)));
  return next > today ? today : next;
}

export interface LearnedConcept {
  step: Step;
  stepIndex: number;
  lessonId: string;
}

/** Tempo do dia em segundos; null quando o tempo ainda não era registrado. */
export const timeOn = (h: History, day: string): number | null =>
  day in h.study ? sum(Object.values(h.study[day]!)) : day < h.studySince ? null : 0;

export function summarize(h: History, trails: Trail[], days: string[]) {
  const inside = new Set(days);
  const times = days.map((day) => ({ day, seconds: timeOn(h, day), xp: h.activity[day] ?? 0 }));
  const known = times.filter((t) => t.seconds !== null);
  const sources: Record<string, number> = {};
  for (const day of days) for (const [source, s] of Object.entries(h.study[day] ?? {})) sources[source] = (sources[source] ?? 0) + s;
  const learned = trails.flatMap((trail) => {
    const lessons = trail.lessons.filter((l) => l.id in h.lessons && inside.has(dayKey(new Date(h.lessons[l.id]!.firstAt))));
    if (lessons.length === 0) return [];
    const concepts: LearnedConcept[] = lessons.flatMap((l) => l.steps.flatMap((step, stepIndex) => (step.concept ? [{ step, stepIndex, lessonId: l.id }] : [])));
    return [{ trail, lessons: lessons.length, concepts }];
  });
  return {
    days: times,
    seconds: known.length ? sum(known.map((t) => t.seconds!)) : null,
    /** Parte do período é anterior ao registro. */
    partial: known.length > 0 && known.length < times.length,
    xp: sum(times.map((t) => t.xp)),
    // Mesmo critério da sequência: houve atividade concluída, ainda que sem XP.
    activeDays: days.filter((d) => d in h.activity).length,
    sources: Object.entries(sources).sort((a, b) => b[1] - a[1]),
    lessons: sum(learned.map((l) => l.lessons)),
    concepts: sum(learned.map((l) => l.concepts.length)),
    learned,
  };
}

export function trailProgress(h: History, trails: Trail[]) {
  return trails
    .flatMap((trail) => {
      const done = trail.lessons.flatMap((l) => (h.lessons[l.id] ? [h.lessons[l.id]!] : []));
      const seconds = sum(Object.values(h.study).map((day) => day[trail.id] ?? 0));
      if (done.length === 0 && seconds === 0) return [];
      const last = done.map((l) => l.at).sort().at(-1) ?? null;
      const before = done.some((l) => dayKey(new Date(l.firstAt)) < h.studySince);
      return [{ trail, done: done.length, dismissed: skipped(trail, h.placements[trail.id]?.lesson, h.lessons).length, seconds: seconds === 0 && before ? null : seconds, challenge: h.challenges[trail.id] ?? null, last }];
    })
    .sort((a, b) => (b.last ?? '').localeCompare(a.last ?? ''));
}
