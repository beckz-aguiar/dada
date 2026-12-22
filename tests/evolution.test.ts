import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { goals, trails } from '../src/content';
import { goalSchema } from '../src/domain/content';
import { daysOf, shift, summarize, timeOn, trailProgress } from '../src/domain/evolution';
import { addStudy, IDLE_MS, studied, timeText } from '../src/domain/study';
import { finish, nextTrail, ongoing, trailStatus } from '../src/store/progress';
import { emptyData, parseData, type Data } from '../src/store/schema';

const storage = createRequire(import.meta.url)('../electron/storage.cjs');
const now = new Date(2026, 11, 22, 10);
const sql = trails.find((t) => t.id === 'sql')!;
const bi = trails.find((t) => t.id === 'bi')!;
const finishLesson = (d: Data, id: string, at: Date) => finish(d, trails, { kind: 'lesson', lessonId: id, first: { [`${id}/e1`]: true } }, at).data;

/** Dados como a versão 0.1 gravava. */
function v1() {
  const d = finishLesson({ ...emptyData(now), name: 'Teste' }, sql.lessons[0]!.id, now);
  const { study: _s, studySince: _d, favorites: _f, goal: _g, tourDone: _t, practice: _p, practiceXp: _x, solved: _s2, queries: _q, boards: _b, placements: _l, opened: _o, completed: _c, repo: _r, notebooks: _n, ...old } = d;
  const lessons = Object.fromEntries(Object.entries(d.lessons).map(([id, { firstAt: _x, ...l }]) => [id, l]));
  const card = { id: 'c', deckId: 'b', front: 'F', back: 'V', hint: '', color: '#8453DE', icon: 'Star', memory: Object.values(d.memory)[0]! };
  return { ...old, version: 1, lessons, decks: [{ id: 'b', name: 'B', color: '#8453DE', icon: 'Star' }], cards: [card], maps: [{ id: 'm', title: 'M', updatedAt: now.toISOString(), ideas: [], links: [] }] };
}

describe('conversão dos dados da 0.1', () => {
  it('preserva tudo e completa o que é novo', () => {
    const old = v1();
    const d = parseData(JSON.stringify(old), now)!;
    const { version: _v, lessons, ...rest } = old;
    expect(d).toMatchObject(rest);
    expect(d).toMatchObject({ version: 6, jobs: [], read: [], stories: [], interviewDay: '', repo: null, notebooks: [], practice: {}, study: {}, studySince: '2026-12-22', favorites: [], goal: null, tourDone: true });
    for (const [id, l] of Object.entries(lessons)) expect(d.lessons[id]).toEqual({ ...l, firstAt: l.at });
    expect(parseData(JSON.stringify(d), new Date(2027, 0, 1))).toEqual(d);
  });
  it('oferece o tour a quem ainda não tinha nada e recusa arquivo incompleto', () => {
    const { study: _s, studySince: _d, favorites: _f, goal: _g, tourDone: _t, practice: _p, practiceXp: _x, solved: _s2, queries: _q, boards: _b, placements: _l, opened: _o, completed: _c, repo: _r, notebooks: _n, ...blank } = emptyData(now);
    expect(parseData(JSON.stringify({ ...blank, version: 1 }), now)!.tourDone).toBe(false);
    expect(parseData(JSON.stringify({ ...v1(), cards: 'x' }), now)).toBeNull();
    expect(parseData(JSON.stringify({ ...emptyData(now), version: 7 }), now)).toBeNull();
  });
  it('converte a 0.2 sem perder o que ela trouxe', () => {
    const { practice: _p, practiceXp: _x, solved: _s, queries: _q, boards: _b, placements: _l, opened: _o, completed: _c, repo: _r, notebooks: _n, ...v2 } = { ...finishLesson(emptyData(now), 'sql-select', now), study: { '2026-12-22': { sql: 60 } }, favorites: ['bi'], goal: 'analise', tourDone: true };
    const d = parseData(JSON.stringify({ ...v2, version: 2 }), now)!;
    expect(d).toEqual({ ...v2, version: 6, jobs: [], read: [], stories: [], interviewDay: '', practice: {}, practiceXp: { day: '2026-12-22', xp: 0 }, solved: {}, queries: {}, boards: [], placements: {}, opened: ['sql-select', 'sql-joins'], completed: {}, repo: null, notebooks: [] });
  });
  it('converte a 0.4 sem mexer em pontos de partida e lições abertas', () => {
    const { repo: _r, notebooks: _n, ...v4 } = { ...finishLesson(emptyData(now), 'sql-select', now), placements: { sql: { lesson: 'sql-joins', at: now.toISOString(), from: 'triagem' as const } }, completed: { bi: now.toISOString() }, tourDone: true };
    expect(parseData(JSON.stringify({ ...v4, version: 4 }), now)).toEqual({ ...v4, version: 6, jobs: [], read: [], stories: [], interviewDay: '', repo: null, notebooks: [] });
  });
  it('guarda e relê um notebook e recusa célula de tipo desconhecido', () => {
    const cell = (kind: string) => ({ ...emptyData(now), notebooks: [{ id: 'n', name: 'Meu', base: 'loja', updatedAt: now.toISOString(), cells: [{ id: 'c', kind, text: '1 + 1' }] }] });
    expect(parseData(JSON.stringify(cell('code')), now)).toEqual(cell('code'));
    expect(parseData(JSON.stringify(cell('html')), now)).toBeNull();
  });
  const doc = (version: number, n = 0) => JSON.stringify({ app: 'dada', version, n });
  const temp = () => mkdtempSync(join(tmpdir(), 'dada-'));
  it('guarda o arquivo antigo uma vez e nunca sobrescreve uma cópia diferente', () => {
    const dir = temp();
    storage.save(dir, doc(1));
    storage.save(dir, doc(2));
    storage.save(dir, doc(2, 1));
    storage.save(dir, doc(2, 2));
    expect(readFileSync(join(dir, 'dada.v1.json'), 'utf8')).toBe(doc(1));
    writeFileSync(join(dir, storage.FILE), doc(1, 9)); // voltou à 0.1, estudou e atualizou de novo
    storage.save(dir, doc(2, 3));
    const kept = readdirSync(dir).filter((f) => f.startsWith('dada.v1'));
    expect(kept.map((f) => readFileSync(join(dir, f), 'utf8')).sort()).toEqual([doc(1), doc(1, 9)]);
  });
  it('guarda a versão anterior quando o arquivo atual foi isolado', () => {
    const dir = temp();
    writeFileSync(join(dir, storage.PREVIOUS), doc(1));
    storage.save(dir, doc(2));
    expect(readFileSync(join(dir, 'dada.v1.json'), 'utf8')).toBe(doc(1));
  });
  it('sem conseguir copiar, não substitui o original', () => {
    const dir = temp();
    storage.save(dir, doc(1));
    mkdirSync(join(dir, 'dada.v1.json')); // impede a criação do arquivo
    expect(() => storage.save(dir, doc(2))).toThrow();
    expect(readFileSync(join(dir, storage.FILE), 'utf8')).toBe(doc(1));
  });
});

describe('tempo de estudo', () => {
  const t = now.getTime();
  const beat = { from: t, to: t + 5000, lastInput: t, focused: true };
  it('conta com foco e interação recente', () => {
    expect(studied(beat)).toEqual({ '2026-12-22': 5000 });
    expect(studied({ ...beat, focused: false })).toEqual({});
  });
  it('para em três minutos sem interação', () => {
    let total = 0;
    for (let at = t; at < t + 3_600_000; at += 5000) total += studied({ from: at, to: at + 5000, lastInput: t, focused: true })['2026-12-22'] ?? 0;
    expect(total).toBe(IDLE_MS);
  });
  it('descarta suspensão e relógio alterado', () => {
    expect(studied({ ...beat, to: t + 7_200_000, lastInput: t + 7_200_000 })).toEqual({});
    expect(studied({ ...beat, to: t - 60_000 })).toEqual({});
  });
  it('divide na virada do dia', () => {
    const midnight = new Date(2027, 0, 1).getTime();
    expect(studied({ from: midnight - 2000, to: midnight + 3000, lastInput: midnight, focused: true })).toEqual({ '2026-12-31': 2000, '2027-01-01': 3000 });
  });
  it('soma por origem e escreve o tempo', () => {
    const log = addStudy(addStudy({}, 'sql', { a: 60_000 }), 'sql', { a: 30_000, b: 100 });
    expect(log).toEqual({ a: { sql: 90 } });
    expect([0, 30, 60, 3600, 4500].map(timeText)).toEqual(['0 min', 'menos de 1 min', '1 min', '1 h', '1 h 15 min']);
  });
});

describe('evolução', () => {
  it('monta semana de segunda a domingo e atravessa mês e ano', () => {
    const week = daysOf('semana', '2027-01-01');
    expect([week[0], week[6]]).toEqual(['2026-12-28', '2027-01-03']);
    expect(daysOf('semana', '2027-01-03')).toEqual(week);
    expect(daysOf('mes', '2028-02-10')).toHaveLength(29);
    expect(shift('mes', '2026-12-31', -1, '2026-12-31')).toBe('2026-11-30');
    expect(shift('mes', '2026-11-30', 1, '2026-12-22')).toBe('2026-12-22');
    expect(shift('dia', '2027-01-01', -1, '2027-01-01')).toBe('2026-12-31');
  });
  it('refazer uma lição não muda quando ela foi aprendida', () => {
    const id = sql.lessons[0]!.id;
    let d = finishLesson(emptyData(now), id, new Date(2026, 10, 10, 9));
    d = finishLesson(d, id, now);
    expect(d.lessons[id]!.at).toBe(now.toISOString());
    const concepts = sql.lessons[0]!.steps.filter((s) => s.concept).length;
    expect(summarize(d, trails, daysOf('mes', '2026-11-01'))).toMatchObject({ lessons: 1, concepts, activeDays: 1 });
    expect(summarize(d, trails, daysOf('mes', '2026-12-01'))).toMatchObject({ lessons: 0, concepts: 0, activeDays: 1 });
  });
  it('separa sem registro de zero, e tempo de dia ativo', () => {
    const d = { ...emptyData(now), study: { '2026-12-23': { sql: 600, revisao: 60 } } };
    expect(timeOn(d, '2026-12-21')).toBeNull();
    expect(timeOn(d, '2026-12-22')).toBe(0);
    expect(summarize(d, trails, daysOf('mes', '2026-11-01')).seconds).toBeNull();
    expect(summarize(d, trails, daysOf('semana', '2026-12-23'))).toMatchObject({ seconds: 660, partial: true, activeDays: 0, sources: [['sql', 600], ['revisao', 60]] });
  });
  it('resume cada trilha iniciada', () => {
    const d = { ...finishLesson(emptyData(now), sql.lessons[0]!.id, now), study: { '2026-12-22': { sql: 300, bi: 20 } }, challenges: { sql: 0.8 } };
    const [first, second] = trailProgress(d, trails);
    expect(first).toMatchObject({ trail: sql, done: 1, seconds: 300, challenge: 0.8, last: now.toISOString() });
    expect(second).toMatchObject({ trail: bi, done: 0, seconds: 20, last: null });
    expect(trailProgress({ ...d, study: {}, studySince: '2026-12-23' }, trails)[0]!.seconds).toBeNull();
  });
});

describe('situação das trilhas e objetivo', () => {
  const later = new Date(now.getTime() + 60_000);
  it('classifica e ordena por estudo recente', () => {
    let d = finishLesson(emptyData(now), bi.lessons[0]!.id, now);
    d = finishLesson(d, sql.lessons[0]!.id, later);
    expect(ongoing(d, trails).map((t) => t.id)).toEqual(['sql', 'bi']);
    for (const l of sql.lessons) d = finishLesson(d, l.id, later);
    expect([sql, bi, trails.find((t) => t.id === 'ml')!].map((t) => trailStatus(d, t))).toEqual(['concluida', 'andamento', 'nova']);
  });
  it('o objetivo orienta só quando não há trilha em andamento', () => {
    const d = emptyData(now);
    expect(nextTrail(d, trails, goals)!.id).toBe(trails[0]!.id);
    expect(nextTrail({ ...d, goal: 'ciencia' }, trails, goals)!.id).toBe('python');
    expect(nextTrail({ ...d, goal: 'nao-existe' }, trails, goals)!.id).toBe(trails[0]!.id);
    expect(nextTrail({ ...finishLesson(d, bi.lessons[0]!.id, now), goal: 'ciencia' }, trails, goals)!.id).toBe('bi');
  });
  it('objetivos seguem o esquema e citam trilhas que existem', () => {
    const raw = goalSchema.array().parse(parse(readFileSync(new URL('../src/content/objetivos.yaml', import.meta.url), 'utf8')));
    expect(raw).toEqual(goals);
    expect(new Set(raw.map((g) => g.id)).size).toBe(raw.length);
    for (const g of raw) for (const id of g.trails) expect(trails.map((t) => t.id), g.id).toContain(id);
  });
});
