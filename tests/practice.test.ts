import { describe, expect, it } from 'vitest';
import { trails, variationsOf } from '../src/content';
import type { Variation } from '../src/domain/content';
import { evaluate } from '../src/domain/formula';
import { build, buildPractice } from '../src/domain/variation';
import { finish, practiceWeight } from '../src/store/progress';
import { emptyData } from '../src/store/schema';
import { seeded } from './seeded';

const now = new Date(2026, 11, 22, 10);
const sql = trails.find((t) => t.id === 'sql')!;
const [one, two] = sql.lessons.map((l) => l.id) as [string, string];

describe('contas do conteúdo', () => {
  it.each([
    ['2 + 3 * 4', 14], ['(2 + 3) * 4', 20], ['10 - 4 - 3', 3], ['-2 * 3', -6], ['7 % 4', 3], ['a / 4', 2.5], ['c.x + 1', 6],
    ['round(2.345, 2)', 2.35], ['mean(1, 2, 6)', 3], ['median(9, 1, 5, 3)', 4], ['max(a, 3) - min(a, 3)', 7],
    ['(a > 3) + (a > 20)', 1], ['a == 10 && c.x != 5 || 1', 1],
  ])('%s', (source, value) => expect(evaluate(source, { a: 10, c: { x: 5 } })).toBeCloseTo(value));
  it.each(['', '2 +', '2 3', '(1', 'nada', 'c.y', 'alert(1)', 'a; 1', 'constructor', 'c.constructor', 'toString(1)', "'x'", 'c'])('recusa %s', (source) => {
    expect(() => evaluate(source, { a: 1, c: { x: 5 } })).toThrow();
  });
});

describe('sorteio', () => {
  const v = (extra: object) => ({ id: 'x', type: 'choice', q: '{a} e {b}', correct: '{r}', wrong: ['{a}', 'zero'], why: 'w', vars: { a: { from: 2, to: 4 }, b: { from: 1, to: 3 } }, calc: { r: 'a * b' }, ...extra }) as Variation;
  it('mesma semente, mesmo exercício', () => {
    expect(build(v({}), seeded(3))).toEqual(build(v({}), seeded(3)));
  });
  it('descarta sorteio ambíguo e respeita a condição', () => {
    const random = seeded(1);
    for (let i = 0; i < 100; i++) {
      const ex = build(v({ when: 'a > 2' }), random);
      if (ex.type !== 'choice') throw new Error();
      expect(ex.wrong).not.toContain(ex.correct); // b = 1 deixaria a certa igual a uma errada
      expect(ex.q.startsWith('2')).toBe(false);
    }
  });
  it('avisa quando não há saída ou a conta não tem resultado', () => {
    expect(() => build(v({ when: 'a > 9' }), seeded(1))).toThrow(/ambiguidade/);
    expect(() => build(v({ calc: { r: 'a / 0' } }), seeded(1))).toThrow();
  });
  it('escreve números em português, crus em código, e preserva lacunas', () => {
    const ex = build(v({ type: 'fill', q: '{r} {r:1} {r:cru}', text: 'X {{Y}} {{{a}}}', extra: ['Z'], correct: undefined, wrong: undefined, vars: { a: [5, 5] }, calc: { r: '1234.5' } }), seeded(1));
    expect(ex).toMatchObject({ q: '1.234,5 1.234,5 1234.5', text: 'X {{Y}} {{5}}' });
  });
});

describe('sessão de treino', () => {
  const sources = (a = 1, b = 1) => [{ lessonId: one, weight: a, variations: variationsOf(one) }, { lessonId: two, weight: b, variations: variationsOf(two) }];
  const random = seeded(5);
  it('traz dez, de todas as lições, sem repetir enunciado, e muda a cada vez', () => {
    const texts = Array.from({ length: 50 }, () => {
      const items = buildPractice(sources(), 10, random);
      expect(items).toHaveLength(10);
      expect(new Set(items.map((i) => i.key)).size).toBe(10);
      expect(new Set(items.map((i) => i.lessonId)).size).toBe(2);
      const seen = items.map(({ exercise: { id: _, why: __, ...e } }) => JSON.stringify(e));
      expect(new Set(seen).size).toBe(10);
      return seen.sort().join();
    });
    expect(new Set(texts).size).toBe(50);
  });
  it('dá mais presença à lição com mais peso, sem excluir a outra', () => {
    let first = 0;
    for (let i = 0; i < 100; i++) {
      const n = buildPractice(sources(4, 1), 10, random).filter((x) => x.lessonId === one).length;
      expect(n).toBeLessThan(10);
      first += n;
    }
    expect(first).toBeGreaterThan(600);
  });
  it('termina quando só há variações escritas', () => {
    const plain = [{ id: 'p', type: 'choice', q: 'q', correct: 'a', wrong: ['b', 'c'], why: 'w' }] as Variation[];
    expect(buildPractice([{ lessonId: one, weight: 1, variations: plain }], 10, random)).toHaveLength(1);
  });
});

describe('resultado do treino', () => {
  const first = (ok: boolean, n = 10) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${one}#${i}`, ok]));
  it('não mexe na agenda, na energia nem nas lições, e conta como dia ativo', () => {
    const start = finish(emptyData(now), trails, { kind: 'lesson', lessonId: one, first: { [`${one}/e1`]: true } }, now).data;
    const { data } = finish(start, trails, { kind: 'practice', first: first(false) }, now);
    for (const k of ['memory', 'energy', 'lessons', 'reviews', 'challenges'] as const) expect(data[k]).toBe(start[k]);
    expect('2026-12-22' in finish(emptyData(now), trails, { kind: 'practice', first: first(false) }, now).data.activity).toBe(true);
  });
  it('para em 30 XP por dia e volta no dia seguinte', () => {
    let d = emptyData(now);
    const gains = [1, 2, 3, 4].map(() => { const r = finish(d, trails, { kind: 'practice', first: first(true) }, now); d = r.data; return [r.outcome.xp, r.outcome.capped]; });
    expect(gains).toEqual([[10, false], [10, false], [10, false], [0, true]]);
    expect(d.xp).toBe(30);
    expect(finish(d, trails, { kind: 'practice', first: first(true, 4) }, new Date(2026, 11, 23)).outcome.xp).toBe(4);
  });
  it('errar aumenta o peso da lição e acertar depois o reduz', () => {
    const lesson = sql.lessons[0]!;
    const d = emptyData(now);
    const bad = finish(d, trails, { kind: 'practice', first: first(false) }, now).data;
    const better = finish(bad, trails, { kind: 'practice', first: first(true) }, now).data;
    expect(practiceWeight(bad, lesson)).toBeGreaterThan(practiceWeight(d, lesson));
    expect(practiceWeight(better, lesson)).toBeLessThan(practiceWeight(bad, lesson));
  });
});
