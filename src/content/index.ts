import type { Base } from '../domain/bases';
import type { ChartChallenge } from '../domain/chart';
import type { FreeStart, MissionFile } from '../domain/git/mission';
import type { Role, Topic } from '../domain/interview';
import type { Bank, Case, Prompt, PracticeKind, Question } from '../domain/simulation';
import type { PythonChallenge } from '../domain/python-challenge';
import type { SqlChallenge } from '../domain/sql';
import type { Exercise, Goal, Lesson, PlacementQuestion, Step, Trail, TrailVariations, Variation } from '../domain/content';

// O formato é garantido por tests/content.test.ts antes de empacotar.
const modules = import.meta.glob<Trail>('./trilhas/*.yaml', { eager: true, import: 'default' });

export const trails: Trail[] = Object.values(modules).sort((a, b) => a.order - b.order);

const goalFile = import.meta.glob<Goal[]>('./objetivos.yaml', { eager: true, import: 'default' });
export const goals: Goal[] = Object.values(goalFile).flat();

export const lessons: { trail: Trail; lesson: Lesson; index: number }[] = trails.flatMap((trail) =>
  trail.lessons.map((lesson, index) => ({ trail, lesson, index })),
);
const lessonById = new Map(lessons.map((l) => [l.lesson.id, l]));
export const findLesson = (id: string) => lessonById.get(id);
export const findTrail = (id: string) => trails.find((t) => t.id === id);

const variationFiles = import.meta.glob<TrailVariations>('./variacoes/*.yaml', { eager: true, import: 'default' });
const variationsByLesson = new Map<string, Variation[]>(Object.values(variationFiles).flatMap((f) => Object.entries(f)));
export const variationsOf = (lessonId: string) => variationsByLesson.get(lessonId) ?? [];

const placementFiles = import.meta.glob<PlacementQuestion[]>('./triagem/*.yaml', { eager: true, import: 'default' });
/** Perguntas da triagem; lista vazia quando a trilha não tem. */
export const placementOf = (trailId: string): PlacementQuestion[] => placementFiles[`./triagem/${trailId}.yaml`] ?? [];

const baseFiles = import.meta.glob<Base>('./bases/*.yaml', { eager: true, import: 'default' });
export const bases: Base[] = Object.values(baseFiles).sort((a, b) => a.order - b.order);
export const findBase = (id: string) => bases.find((b) => b.id === id);

// Os dados só são lidos quando alguém abre a base.
const tableFiles = import.meta.glob<string>('./bases/*/*.csv', { query: '?raw', import: 'default' });
export const loadCsv = (baseId: string, table: string): Promise<string> => tableFiles[`./bases/${baseId}/${table}.csv`]!();

const sqlFiles = import.meta.glob<SqlChallenge[]>('./desafios-sql/*.yaml', { eager: true, import: 'default' });
/** Desafios de SQL da base, do nível mais simples ao mais avançado. */
export const sqlChallenges = (baseId: string): SqlChallenge[] => sqlFiles[`./desafios-sql/${baseId}.yaml`] ?? [];
const chartFiles = import.meta.glob<ChartChallenge[]>('./desafios-graficos/*.yaml', { eager: true, import: 'default' });
export const chartChallenges = (baseId: string): ChartChallenge[] => chartFiles[`./desafios-graficos/${baseId}.yaml`] ?? [];
const pythonFiles = import.meta.glob<PythonChallenge[]>('./desafios-python/*.yaml', { eager: true, import: 'default' });
export const pythonChallenges = (baseId: string): PythonChallenge[] => pythonFiles[`./desafios-python/${baseId}.yaml`] ?? [];

export const findPythonChallenge = (id: string) => findIn(pythonChallenges, id);
export const findSqlChallenge = (id: string) => findIn(sqlChallenges, id);
export const findChartChallenge = (id: string) => findIn(chartChallenges, id);
function findIn<T extends { id: string }>(list: (baseId: string) => T[], id: string): { base: Base; challenge: T; next?: T } | undefined {
  for (const base of bases) {
    const all = list(base.id);
    const i = all.findIndex((c) => c.id === id);
    if (i >= 0) return { base, challenge: all[i]!, next: all[i + 1] };
  }
}

const missionFiles = import.meta.glob<MissionFile[]>('./missoes-git/*.yaml', { eager: true, import: 'default' });
/** Missões de Git, do nível mais simples ao mais avançado. */
export const missions: MissionFile[] = Object.keys(missionFiles).sort().flatMap((f) => missionFiles[f]!);
export function findMission(id: string): { mission: MissionFile; next?: MissionFile } | undefined {
  const i = missions.findIndex((m) => m.id === id);
  return i < 0 ? undefined : { mission: missions[i]!, next: missions[i + 1] };
}
const freeFile = import.meta.glob<FreeStart>('./git/livre.yaml', { eager: true, import: 'default' });
export const freeStart: FreeStart = Object.values(freeFile)[0]!;

const topicFile = import.meta.glob<Topic[]>('./entrevista/assuntos.yaml', { eager: true, import: 'default' });
/** Assuntos que uma vaga pode pedir. */
export const topics: Topic[] = Object.values(topicFile).flat();
export const findTopic = (id: string) => topics.find((t) => t.id === id);
const roleFile = import.meta.glob<Role[]>('./entrevista/cargos.yaml', { eager: true, import: 'default' });
export const roles: Role[] = Object.values(roleFile).flat();
export const findRole = (id: string) => roles.find((r) => r.id === id);

const askFiles = import.meta.glob<Question[]>(['./entrevista/perguntas/*.yaml', '!./entrevista/perguntas/casos.yaml', '!./entrevista/perguntas/pratica.yaml'], { eager: true, import: 'default' });
const caseFiles = import.meta.glob<Case[]>('./entrevista/perguntas/casos.yaml', { eager: true, import: 'default' });
const afterFiles = import.meta.glob<Record<PracticeKind, Prompt[]>>('./entrevista/perguntas/pratica.yaml', { eager: true, import: 'default' });
/** Tudo o que uma simulação de entrevista pode sortear. */
export const bank: Bank = {
  questions: Object.values(askFiles).flat(),
  cases: Object.values(caseFiles).flat(),
  prompts: Object.values(afterFiles)[0]!,
  challenges: bases.flatMap((b) => [
    ...sqlChallenges(b.id).map((c) => ({ kind: 'sql' as const, id: c.id, level: c.level })),
    ...pythonChallenges(b.id).map((c) => ({ kind: 'python' as const, id: c.id, level: c.level })),
    ...chartChallenges(b.id).map((c) => ({ kind: 'graficos' as const, id: c.id, level: c.level })),
  ]),
};

export interface KeyedExercise {
  key: string;
  trail: Trail;
  lesson: Lesson;
  exercise: Exercise;
}
export const exerciseKey = (lessonId: string, exerciseId: string) => `${lessonId}/${exerciseId}`;

export const exercises: KeyedExercise[] = lessons.flatMap(({ trail, lesson }) =>
  lesson.exercises.map((exercise) => ({ key: exerciseKey(lesson.id, exercise.id), trail, lesson, exercise })),
);
const exerciseByKey = new Map(exercises.map((e) => [e.key, e]));
export const findExercise = (key: string) => exerciseByKey.get(key);

export const concepts: { trail: Trail; lesson: Lesson; step: Step; stepIndex: number }[] = lessons.flatMap(({ trail, lesson }) =>
  lesson.steps.flatMap((step, stepIndex) => (step.concept ? [{ trail, lesson, step, stepIndex }] : [])),
);
