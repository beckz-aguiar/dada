import { describe, expect, it } from 'vitest';
import { trails } from '../src/content';
import { finish, rememberQuery, removeQuery, saveQuery, seeSolution } from '../src/store/progress';
import { emptyData, parseData } from '../src/store/schema';

const now = new Date(2026, 11, 22, 10);
const later = new Date(2026, 11, 23, 10);
const solve = (d: ReturnType<typeof emptyData>, at = now) => finish(d, trails, { kind: 'solve', id: 'loja-x', xp: 15 }, at);

describe('desafio de treino', () => {
  it('dá XP uma vez; repetir conta como dia ativo e guarda a primeira data', () => {
    const one = solve(emptyData(now));
    expect(one.outcome).toMatchObject({ xp: 15, streak: 1 });
    const two = solve(one.data, later);
    expect(two.outcome).toMatchObject({ xp: 0, streak: 2 });
    expect(two.data.xp).toBe(15);
    expect(two.data.activity).toEqual({ '2026-12-22': 15, '2026-12-23': 0 });
    expect(two.data.solved).toEqual({ 'loja-x': { at: now.toISOString(), seen: false } });
  });
  it('ver a solução antes tira o XP, mas não impede de praticar', () => {
    const seen = seeSolution(emptyData(now), 'loja-x');
    expect(seen.solved).toEqual({ 'loja-x': { at: null, seen: true } });
    const r = solve(seen);
    expect(r.outcome.xp).toBe(0);
    expect(r.data.solved['loja-x']).toEqual({ at: now.toISOString(), seen: true });
    expect(r.data.streak.count).toBe(1);
  });
  it('ver a solução depois de resolver não muda nada', () => {
    const { data } = solve(emptyData(now));
    expect(seeSolution(data, 'loja-x')).toBe(data);
  });
  it('não mexe em agenda, energia nem lições', () => {
    const d = emptyData(now);
    const { data } = solve(d);
    expect([data.memory, data.energy, data.lessons, data.practice]).toEqual([d.memory, d.energy, d.lessons, d.practice]);
  });
});

describe('consultas guardadas', () => {
  it('guarda as últimas 50 por base, sem duplicar, e consulta livre não conta como atividade', () => {
    let d = emptyData(now);
    for (let i = 1; i <= 60; i++) d = rememberQuery(d, 'loja', `SELECT ${i};`, now);
    d = rememberQuery(d, 'loja', '  SELECT 30;\n', now);
    d = rememberQuery(d, 'loja', '   ', now);
    d = rememberQuery(d, 'hospital', 'SELECT 1;', now);
    const { recent } = d.queries.loja!;
    expect(recent).toHaveLength(50);
    expect(recent.slice(0, 2).map((r) => r.sql)).toEqual(['SELECT 30;', 'SELECT 60;']);
    expect(new Set(recent.map((r) => r.sql)).size).toBe(50);
    expect(d.queries.hospital!.recent).toHaveLength(1);
    expect([d.xp, d.activity, d.streak.lastDay]).toEqual([0, {}, null]);
  });
  it('salva, substitui pelo nome e exclui, só na base escolhida', () => {
    let d = saveQuery(emptyData(now), 'loja', { id: 'a', name: 'Receita', sql: 'SELECT 1' }, now);
    d = saveQuery(d, 'loja', { id: 'b', name: 'Receita', sql: 'SELECT 2' }, now);
    d = saveQuery(d, 'hospital', { id: 'c', name: 'Receita', sql: 'SELECT 3' }, now);
    expect(d.queries.loja!.saved.map((s) => s.sql)).toEqual(['SELECT 2']);
    expect(parseData(JSON.stringify(d), now)).toEqual(d);
    d = removeQuery(d, 'loja', 'b');
    expect([d.queries.loja!.saved, d.queries.hospital!.saved.length]).toEqual([[], 1]);
  });
  it('guarda painéis na cópia e recusa mais de seis gráficos', () => {
    const chart = { subject: 'vendas', type: 'bar' as const, by: 'loja', grain: 'month' as const, measure: { op: 'count' as const, field: null, per: null }, measure2: null, filters: [] };
    const board = (n: number) => ({ id: 'p', base: 'loja', title: 'Rede', updatedAt: now.toISOString(), filters: [{ field: 'regiao', values: ['Sul'] }], charts: Array.from({ length: n }, (_, i) => ({ id: `g${i}`, title: '', chart })) });
    const d = { ...emptyData(now), boards: [board(6)] };
    expect(parseData(JSON.stringify(d), now)).toEqual(d);
    expect(parseData(JSON.stringify({ ...d, boards: [board(7)] }), now)).toBeNull();
  });
  it('abre dados da versão 3 gravados antes dos ambientes', () => {
    const { solved: _s, queries: _q, boards: _b, ...old } = emptyData(now);
    expect(parseData(JSON.stringify(old), now)).toEqual(emptyData(now));
  });
});
