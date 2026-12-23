import { describe, expect, it } from 'vitest';
import { goals, placementOf, trails } from '../src/content';
import type { Trail } from '../src/domain/content';
import { trailProgress } from '../src/domain/evolution';
import { challengeShare, nextStep, type Answers } from '../src/domain/placement';
import { countIn, dismissed, doneIn, finish, isUnlocked, nextLesson, nextTrail, pending, place, trailDone, trailStatus } from '../src/store/progress';
import { emptyData, parseData, type Data } from '../src/store/schema';

const at = (minute: number) => new Date(2026, 11, 22, 10, minute);
const base = trails.find((t) => t.id === 'fundamentos')!;
const questions = placementOf('fundamentos');
const ids = base.lessons.map((l) => l.id);
const done = (d: Data, id: string, minute: number, catalog = trails) => finish(d, catalog, { kind: 'lesson', lessonId: id, first: { [`${id}/e1`]: true } }, at(minute)).data;
const open = (d: Data, trail = base) => trail.lessons.filter((_, i) => isUnlocked(d, trail, i)).map((l) => l.id);

/** Responde até o fim; `miss` diz quais perguntas não são acertadas. */
function run(miss: string[]) {
  const answers: Answers = {};
  for (;;) {
    const step = nextStep(base, questions, answers);
    if (step.kind === 'result') return { ...step, asked: Object.keys(answers).length };
    answers[step.question.id] = !miss.includes(step.question.id);
  }
}

describe('triagem', () => {
  it('acertar tudo leva ao último nível, em 12 perguntas, sem dispensá-lo', () => {
    const r = run([]);
    expect(r).toMatchObject({ asked: 12, cause: null });
    expect(r.start.id).toBe(ids[6]);
    expect(r.firm.map((l) => l.id)).toEqual(ids.slice(0, 6));
  });
  it('quem não conhece a base responde só ao primeiro nível', () => {
    const r = run(questions.map((q) => q.id));
    expect([r.start.id, r.asked, r.firm.length]).toEqual([ids[0], 4, 0]);
  });
  it.each(questions.map((q, i) => [q.id, q.lesson, (Math.floor(i / 4) + 1) * 4] as const))('errar só %s sugere %s e termina no nível', (id, lesson, asked) => {
    const r = run([id]);
    expect([r.start.id, r.cause?.id, r.asked]).toEqual([lesson, lesson, asked]);
    expect(r.firm.map((l) => l.id)).not.toContain(lesson);
  });
});

describe('ponto de partida', () => {
  it('abre e dispensa o que vem antes, sem contar como estudado', () => {
    const d0 = emptyData(at(0));
    const d = place(d0, base, ids[4]!, 'escolha', at(1));
    expect(open(d)).toEqual(ids.slice(0, 5));
    expect(Object.keys(dismissed(d, base))).toEqual(ids.slice(0, 4));
    expect([doneIn(d, base), countIn(d, base), trailStatus(d, base)]).toEqual([0, 4, 'nova']);
    expect(nextLesson(d, base)!.id).toBe(ids[4]);
    const { placements: _p, opened: _o, ...rest } = d;
    const { placements: _p0, opened: _o0, ...before } = d0;
    expect(rest).toEqual(before);
    expect(parseData(JSON.stringify(d), at(2))).toEqual(d);
  });
  it('concluir uma dispensada a devolve à conta', () => {
    const d = done(place(emptyData(at(0)), base, ids[4]!, 'escolha', at(1)), ids[1]!, 2);
    expect([doneIn(d, base), countIn(d, base)]).toEqual([1, 5]);
    expect(trailProgress(d, trails)[0]).toMatchObject({ done: 1, dismissed: 3 });
  });
  it('recomeçar antes tira a dispensa e não fecha nada', () => {
    let d = done(place(emptyData(at(0)), base, ids[4]!, 'triagem', at(1)), ids[4]!, 2);
    const before = open(d);
    expect(nextLesson(d, base)!.id).toBe(ids[5]);
    d = place(d, base, ids[0]!, 'inicio', at(3));
    expect(open(d)).toEqual(before);
    expect(dismissed(d, base)).toEqual({});
    expect(nextLesson(d, base)!.id).toBe(ids[0]);
    d = done(d, ids[0]!, 4);
    expect(nextLesson(d, base)!.id).toBe(ids[1]);
  });
  it('a trilha termina com lições concluídas ou dispensadas', () => {
    let d = place(emptyData(at(0)), base, ids[6]!, 'triagem', at(1));
    d = done(d, ids[6]!, 2);
    expect(trailDone(d, base)).toBe(false);
    d = done(d, ids[7]!, 3);
    expect(trailDone(d, base)).toBe(true);
    expect(d.completed.fundamentos).toBe(at(3).toISOString());
    expect(nextTrail(d, [base], goals)).toBeUndefined();
  });
});

describe('lições acrescentadas a uma trilha já publicada', () => {
  const OLD = ['fundamentos-formatos', 'fundamentos-oltp-olap', 'fundamentos-qualidade'];
  const old: Trail = { ...base, lessons: OLD.map((id) => base.lessons.find((l) => l.id === id)!) };
  /** Dados como a versão 0.3 gravava. */
  const v3 = (n: number) => {
    let d = emptyData(at(0));
    for (let i = 0; i < n; i++) d = done(d, OLD[i]!, i, [old]);
    const { placements: _p, opened: _o, completed: _c, repo: _r, notebooks: _n, ...rest } = d;
    return parseData(JSON.stringify({ ...rest, version: 3 }), at(30))!;
  };
  it('trilha não iniciada começa pela primeira lição nova', () => {
    const d = v3(0);
    expect(d).toMatchObject({ version: 6, opened: [], completed: {}, placements: {} });
    expect(open(d)).toEqual([ids[0]]);
  });
  it.each([1, 2])('com %i de três, nada se fecha e a sugestão segue adiante', (n) => {
    const d = v3(n);
    for (const id of OLD.slice(0, n + 1)) expect(open(d)).toContain(id);
    expect(open(d)).toContain(ids[0]);
    expect(nextLesson(d, base)!.id).toBe(n === 1 ? 'fundamentos-metricas' : 'fundamentos-qualidade');
    expect(trailStatus(d, base)).toBe('andamento');
  });
  it('concluída continua concluída, com cinco lições novas abertas', () => {
    const d = v3(3);
    expect(d.completed).toEqual({ fundamentos: at(2).toISOString() });
    expect([trailDone(d, base), pending(d, base).length]).toEqual([true, 5]);
    expect(open(d)).toEqual(ids);
  });
  it('depois do que há adiante, sugere o que ficou para trás', () => {
    let d = v3(2);
    for (const [i, id] of ['fundamentos-qualidade', 'fundamentos-fluxo', 'fundamentos-arquitetura'].entries()) d = done(d, id, 40 + i);
    expect(nextLesson(d, base)!.id).toBe(ids[0]);
  });
});

it('o desafio tem até 16 exercícios e cobre todas as lições', () => {
  expect([3, 4, 5, 8, 20].map(challengeShare)).toEqual([4, 4, 3, 2, 1]);
});
