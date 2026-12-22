import { describe, expect, it } from 'vitest';
import type { Exercise } from '../src/domain/content';
import { blanks, fillParts, isCorrect, shuffle, shuffleAway } from '../src/domain/exercise';
import * as g from '../src/domain/gamification';
import { accuracy, answerCurrent, isFinished, startSession } from '../src/domain/session';
import { intervalText, isDue, newMemory, review } from '../src/domain/srs';

const base = { id: 'x', q: 'q', why: 'w' };

describe('correção dos sete formatos', () => {
  const cases: [Exercise, unknown, unknown][] = [
    [{ ...base, type: 'choice', correct: 'a', wrong: ['b', 'c'] }, 'a', 'b'],
    [{ ...base, type: 'multi', correct: ['a', 'b'], wrong: ['c'] }, ['b', 'a'], ['a', 'b', 'c']],
    [{ ...base, type: 'order', items: ['a', 'b', 'c'] }, ['a', 'b', 'c'], ['b', 'a', 'c']],
    [{ ...base, type: 'match', pairs: [['a', '1'], ['b', '2'], ['c', '3']] }, { a: '1', b: '2', c: '3' }, { a: '1', b: '3', c: '2' }],
    [{ ...base, type: 'fill', text: 'x {{A}} y {{B}}', extra: ['C'] }, ['A', 'B'], ['B', 'A']],
    [{ ...base, type: 'spot', lines: ['a', 'b'], errorLine: 2 }, 2, 1],
    [{ ...base, type: 'sort', groups: { g1: ['a'], g2: ['b'] } }, { a: 'g1', b: 'g2' }, { a: 'g1' }],
  ];
  it.each(cases)('$type', (ex, right, wrong) => {
    expect(isCorrect(ex, right as never)).toBe(true);
    expect(isCorrect(ex, wrong as never)).toBe(false);
  });
  it('separa lacunas e texto', () => {
    expect(blanks('{{A}} de {{*}}')).toEqual(['A', '*']);
    expect(fillParts('{{A}} de {{*}}')).toEqual(['', ' de ', '']);
  });
  it('embaralha sem perder itens e nunca devolve a ordem certa', () => {
    expect(shuffle([1, 2, 3, 4]).sort()).toEqual([1, 2, 3, 4]);
    expect(shuffleAway([1, 2, 3], () => 0.999)).not.toEqual([1, 2, 3]);
  });
});

it('erro volta ao fim e a precisão usa a primeira tentativa', () => {
  let s = startSession(['a', 'b']);
  s = answerCurrent(s, false);
  expect(s.queue).toEqual(['b', 'a']);
  s = answerCurrent(answerCurrent(s, true), true);
  expect(isFinished(s)).toBe(true);
  expect(accuracy(s)).toBe(0.5);
});

describe('sequência', () => {
  const s = { count: 3, best: 3, lastDay: '2026-03-10', freezes: 0 };
  const day = (d: number, h = 12) => new Date(2026, 2, d, h);
  it('cresce no dia seguinte e ignora o mesmo dia', () => {
    expect(g.registerDay(s, day(11)).count).toBe(4);
    expect(g.registerDay(s, day(10, 23))).toBe(s);
  });
  it('zera sem protetor e gasta o protetor quando há', () => {
    expect(g.currentStreak(s, day(12))).toBe(0);
    expect(g.registerDay(s, day(12)).count).toBe(1);
    const p = { ...s, freezes: 1 };
    expect(g.currentStreak(p, day(12))).toBe(3);
    expect(g.registerDay(p, day(12))).toMatchObject({ count: 4, freezes: 0 });
  });
  it('usa o dia local, não o UTC', () => {
    expect(g.dayKey(new Date(2026, 2, 10, 23, 59))).toBe('2026-03-10');
    expect(g.lastDays(day(1), 2)).toEqual(['2026-02-28', '2026-03-01']);
  });
  it('dá um protetor a cada sete dias, até o limite', () => {
    expect(g.registerDay({ ...s, count: 6, freezes: 2 }, day(11)).freezes).toBe(2);
    expect(g.registerDay({ ...s, count: 6 }, day(11)).freezes).toBe(1);
  });
});

it('energia recupera com o tempo sem passar do limite nem perder a fração', () => {
  const t0 = new Date(2026, 0, 1, 10);
  const at = (min: number) => new Date(t0.getTime() + min * 60_000);
  const e = { value: 1, updatedAt: t0.getTime() };
  expect(g.currentEnergy(e, at(29)).value).toBe(1);
  expect(g.currentEnergy(e, at(45))).toEqual({ value: 2, updatedAt: at(30).getTime() });
  expect(g.currentEnergy(e, at(9999)).value).toBe(g.MAX_ENERGY);
  expect(g.changeEnergy({ ...e, value: 0 }, -1, t0).value).toBe(0);
});

it('nível deriva do XP', () => {
  expect([0, 49, 50, 149, 150].map((x) => g.levelOf(x).level)).toEqual([1, 1, 2, 2, 3]);
});

describe('revisão espaçada', () => {
  const now = new Date(2026, 0, 1, 10);
  it('erro volta antes do acerto', () => {
    const ok = review(newMemory(now), 3, now);
    const bad = review(newMemory(now), 1, now);
    expect(Date.parse(bad.dueAt)).toBeLessThan(Date.parse(ok.dueAt));
    expect(isDue(ok, now)).toBe(false);
  });
  it('sobrevive a virar JSON e aumenta o intervalo', () => {
    const a = JSON.parse(JSON.stringify(review(newMemory(now), 3, now)));
    const later = new Date(a.dueAt);
    const b = review(a, 3, later);
    expect(Date.parse(b.dueAt) - later.getTime()).toBeGreaterThan(later.getTime() - now.getTime());
  });
  it('mostra o intervalo de forma legível', () => {
    const at = (min: number) => ({ ...newMemory(now), dueAt: new Date(now.getTime() + min * 60_000).toISOString() });
    expect([10, 180, 1440, 5 * 1440, 60 * 1440, 400 * 1440].map((m) => intervalText(at(m), now))).toEqual(['10 min', '3 h', '1 dia', '5 dias', '2 meses', '1 ano']);
  });
});
