import { describe, expect, it } from 'vitest';
import { findLesson, findRole, roles, topics } from '../src/content';
import { RATINGS, SENIORITIES, usualTopics, type Job, type Seniority } from '../src/domain/interview';
import { buildPrep, daysBetween, isActive, MINUTES_A_DAY, splitByTime, type Known } from '../src/domain/prep';

const none: Known = { level: (id) => findLesson(id)!.lesson.level, lesson: () => null, solved: () => 0, read: [] };
const job = (role: string, seniority: Seniority, topics: Job['topics']): Job => ({ id: 'j', role, seniority, name: '', company: '', date: null, topics, skipped: [], note: '', archived: false, simulations: [], updatedAt: '' });
const prep = (j: Job, known: Partial<Known> = {}) => buildPrep(j, findRole(j.role)!, topics, { ...none, ...known });
const ids = (j: Job) => prep(j).map((s) => s.topic.id);
const step = (j: Job, id: string, known: Partial<Known> = {}) => prep(j, known).find((s) => s.topic.id === id)!;

describe('ordem do preparo', () => {
  it('com o mesmo peso, o que nunca viu vem antes do que usa com segurança, que vira revisão', () => {
    const j = job('analista-bi', 'pleno', { indicadores: 3, comunicacao: 0 });
    expect(ids(j)).toEqual(['comunicacao', 'indicadores']);
    expect(step(j, 'indicadores')).toMatchObject({ review: true, reason: 'Você já usa com segurança. Uma revisão curta basta.' });
    expect(step(j, 'indicadores').items).toHaveLength(1);
    expect(step(j, 'comunicacao').reason).toBe('É central nesta vaga, e você nunca viu.');
  });
  it('põe a base antes, mesmo quando pesa menos, e diz para quê', () => {
    const j = job('engenharia-analytics', 'junior', { orquestracao: 0, pipelines: 2, dbt: 0, git: 1, modelagem: 1, sql: 2 });
    const order = ids(j);
    for (const [base, top] of [['pipelines', 'orquestracao'], ['git', 'dbt'], ['modelagem', 'dbt'], ['sql', 'modelagem']] as const) expect(order.indexOf(base), `${base} antes de ${top}`).toBeLessThan(order.indexOf(top));
    expect(step(j, 'git').reason).toBe('É importante nesta vaga, e você conhece a ideia. É base para: dbt.');
  });
  it('passa por cima de uma base que a vaga não pede', () => {
    expect(ids(job('analista-bi', 'pleno', { powerbi: 0, sql: 2 }))).toEqual(['sql', 'powerbi']);
  });
  it('base que já domina não precisa vir antes', () => {
    expect(ids(job('analista-bi', 'pleno', { powerbi: 0, modelagem: 3, sql: 3 }))[0]).toBe('powerbi');
  });
  it('assunto sem avaliação e assunto acrescentado têm motivo próprio', () => {
    const j = job('analista-bi', 'pleno', { sql: null, dbt: 0 });
    expect(step(j, 'sql').reason).toMatch(/você não disse quanto sabe/);
    expect(step(j, 'dbt').reason).toBe('Você marcou que a vaga pede, e você nunca viu.');
  });
  it('vale para todo cargo, senioridade e avaliação: ninguém some, nada se repete, base antes', () => {
    for (const r of roles) for (const s of SENIORITIES) for (const rating of [null, ...RATINGS.keys()]) {
      const j = job(r.id, s.id, Object.fromEntries(usualTopics(r, s.id).map((t) => [t, rating])));
      const steps = prep(j);
      const order = steps.map((x) => x.topic.id);
      expect([...order].sort()).toEqual(usualTopics(r, s.id).sort());
      expect(steps.every((x) => x.items.length > 0 && x.reason.length > 0)).toBe(true);
      if (rating !== 3) for (const x of steps) for (const n of x.topic.needs) if (order.includes(n)) expect(order.indexOf(n)).toBeLessThan(order.indexOf(x.topic.id));
    }
  });
});

describe('atividades da etapa', () => {
  const lessons = (j: Job, id: string) => step(j, id).items.flatMap((i) => (i.kind === 'lesson' ? [i.id] : []));
  it('acompanham a senioridade e o que a pessoa já sabe', () => {
    expect(lessons(job('analista-bi', 'junior', { sql: 0 }), 'sql')).not.toContain('sql-desempenho');
    expect(lessons(job('analista-bi', 'senior', { sql: 0 }), 'sql')).toHaveLength(8);
    expect(lessons(job('analista-bi', 'senior', { sql: 2 }), 'sql')).not.toContain('sql-consulta');
    expect(lessons(job('engenharia-analytics', 'junior', { nuvem: 0 }), 'nuvem')).toEqual(['engenharia-armazenamento']);
  });
  it('assunto sem lição traz o resumo', () => {
    const j = job('engenharia-analytics', 'pleno', { dbt: 0 });
    expect(step(j, 'dbt').items).toEqual([{ kind: 'summary', id: 'dbt', done: false }]);
    expect(step(j, 'dbt', { read: ['dbt'] })).toMatchObject({ done: true, minutes: 0 });
  });
  it('aproveita o que já foi feito, dispensado ou praticado', () => {
    const j = job('analista-bi', 'pleno', { sql: 0 });
    const s = step(j, 'sql', { lesson: (id) => (id === 'sql-consulta' ? 'done' : id === 'sql-filtrar' ? 'dismissed' : null), solved: () => 3 });
    expect(s.items.filter((i) => i.done).map((i) => i.id)).toEqual(['sql-consulta', 'sql-filtrar', 'sql']);
    expect(s).toMatchObject({ done: false, minutes: 90 });
    expect(step(j, 'sql', { lesson: () => 'done', solved: () => 2 }).done).toBe(false);
  });
});

describe('tempo até a entrevista', () => {
  const j = job('analista-bi', 'pleno', { sql: 0, powerbi: 0, estatistica: 1, indicadores: 3 });
  const steps = prep(j);
  it('com pouco tempo, separa o começo da lista', () => {
    const { essential, later } = splitByTime(steps, '2026-12-24', '2026-12-22');
    expect(essential.map((s) => s.topic.id)).toEqual(['sql']);
    expect([...essential, ...later]).toEqual(steps);
  });
  it('sem data, com data passada ou com folga, não divide', () => {
    for (const date of [null, '2026-12-21', '2027-03-01']) expect(splitByTime(steps, date, '2026-12-22')).toEqual({ essential: steps, later: [] });
  });
  it('preenche o tempo que há, mesmo quando a próxima etapa é grande', () => {
    const list = prep(job('analista-bi', 'pleno', { comunicacao: 0, sql: 1, estatistica: 1 }));
    expect(list.map((s) => [s.topic.id, s.minutes])).toEqual([['comunicacao', 15], ['sql', 140], ['estatistica', 45]]);
    expect(splitByTime(list, '2026-12-24', '2026-12-22').later.map((s) => s.topic.id)).toEqual(['estatistica']);
  });
  it('no dia da entrevista ainda conta uma hora', () => {
    const { essential, later } = splitByTime(prep(job('analista-bi', 'pleno', { indicadores: 0, comunicacao: 0, visualizacao: 0 })), '2026-12-22', '2026-12-22');
    expect(essential.reduce((n, s) => n + s.minutes, 0)).toBeGreaterThanOrEqual(MINUTES_A_DAY);
    expect(later.length).toBeGreaterThan(0);
  });
  it('conta dias na virada de mês e de ano', () => {
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2);
  });
  it('vaga arquivada ou com data passada sai do atalho', () => {
    expect(isActive({ ...j, date: '2026-12-22' }, '2026-12-22')).toBe(true);
    expect(isActive({ ...j, date: '2026-12-21' }, '2026-12-22')).toBe(false);
    expect(isActive({ ...j, archived: true }, '2026-12-22')).toBe(false);
  });
});
