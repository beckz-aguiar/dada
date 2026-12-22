import { readFileSync } from 'node:fs';
import initSqlJs from 'sql.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { z } from 'zod';
import type { Base, Cell } from '../src/domain/bases';
import * as g from '../src/domain/chart';
import { prepare, runSql } from '../src/sql/engine';

const ids = ['loja', 'streaming', 'hospital'];
const bases = new Map(ids.map((id) => [id, parse(readFileSync(`src/content/bases/${id}.yaml`, 'utf8')) as Base]));
const challenges = ids.flatMap((id) => z.array(g.chartChallengeSchema).parse(parse(readFileSync(`src/content/desafios-graficos/${id}.yaml`, 'utf8'))).map((c) => [c.id, id, c] as const));
const dbs = new Map<string, ReturnType<ReturnType<typeof prepare>['open']>>();
beforeAll(async () => {
  const SQL = await initSqlJs({ useOldExtensionFunctions: false } as Parameters<typeof initSqlJs>[0]);
  for (const [id, b] of bases) dbs.set(id, prepare(SQL, b, Object.fromEntries(b.tables.map((t) => [t.name, readFileSync(`src/content/bases/${id}/${t.name}.csv`, 'utf8')]))).open());
});
const subject = (base: string, id: string) => bases.get(base)!.subjects.find((s) => s.id === id)!;
const rows = (base: string, q: g.Query) => runSql(dbs.get(base)!, q.sql, 5000, q.params).result!.rows;
const load = (base: string, c: g.Chart, extra: g.Filter[] = []) => {
  const s = subject(base, c.subject);
  return g.chartData(s, c, rows(base, g.chartQuery(s, c, extra)), rows(base, g.chartQuery(s, c, extra, false)));
};
const m = (op: g.Op, field: string | null = null, per: string | null = null): g.Measure => ({ op, field, per });
const chart = (part: Partial<g.Chart>): g.Chart => ({ subject: 'conversao', type: 'bar', by: 'loja', grain: 'month', measure: m('sum', 'compras'), measure2: null, filters: [], ...part });
/** Cálculo por fora, em JavaScript, sobre as linhas do assunto. */
const raw = (base: string, id: string): Record<string, Cell>[] => {
  const out = runSql(dbs.get(base)!, subject(base, id).sql, 10_000).result!;
  return out.rows.map((r) => Object.fromEntries(out.columns.map((c, i) => [c, r[i]!])));
};
const values = (d: g.ChartData) => Object.fromEntries(d.points.map((p) => [p.key, p.value]));

describe('consulta do gráfico', () => {
  it('a razão divide as somas, no grupo e no total', () => {
    const d = load('loja', chart({ by: 'canal', measure: m('ratio', 'compras', 'visitas') }));
    const all = raw('loja', 'conversao');
    const rate = (list: typeof all) => list.reduce((n, r) => n + Number(r.compras), 0) / list.reduce((n, r) => n + Number(r.visitas), 0);
    expect(values(d)['online']).toBeCloseTo(rate(all.filter((r) => r.canal === 'online')), 10);
    expect(d.total).toBeCloseTo(rate(all), 10);
    const average = d.points.reduce((n, p) => n + p.value!, 0) / d.points.length;
    expect(Math.abs(average - d.total!)).toBeGreaterThan(0.01);
  });
  it('todas as medidas batem com a conta feita por fora', () => {
    const all = raw('hospital', 'atendimentos').filter((r) => r.setor === 'Pediatria');
    const waits = all.flatMap((r) => (r.espera === null ? [] : [Number(r.espera)])).sort((a, b) => a - b);
    const n = waits.length;
    const sum = waits.reduce((a, b) => a + b, 0);
    const want: [g.Measure, number][] = [
      [m('sum', 'espera'), sum], [m('avg', 'espera'), sum / n], [m('min', 'espera'), waits[0]!], [m('max', 'espera'), waits[n - 1]!],
      [m('median', 'espera'), n % 2 ? waits[(n - 1) / 2]! : (waits[n / 2 - 1]! + waits[n / 2]!) / 2],
      [m('count'), all.length], [m('distinct', 'risco'), new Set(all.map((r) => r.risco)).size],
    ];
    for (const [measure, value] of want) {
      const c = chart({ subject: 'atendimentos', by: 'setor', measure });
      expect(values(load('hospital', c))['Pediatria'], measure.op).toBeCloseTo(value, 8);
      expect(load('hospital', { ...c, filters: [{ field: 'setor', values: ['Pediatria'] }] }).total, `${measure.op} total`).toBeCloseTo(value, 8);
    }
  });
  it('agrupa datas em cada período, em ordem', () => {
    const at = (grain: g.Grain) => load('loja', chart({ by: 'mes', grain, type: 'line' })).points;
    expect(at('year').map((p) => p.label)).toEqual(['2024', '2025']);
    expect(at('quarter').map((p) => p.label).slice(0, 5)).toEqual(['1º tri/24', '2º tri/24', '3º tri/24', '4º tri/24', '1º tri/25']);
    expect([at('month').length, at('month')[2]!.label]).toEqual([24, 'mar/24']);
    for (const grain of ['quarter', 'year'] as const) expect(at(grain).reduce((n, p) => n + p.value!, 0)).toBe(3000);
  });
  it('completa períodos sem linhas: zero na soma, vazio na média', () => {
    const c = chart({ subject: 'vendas', by: 'data', grain: 'day', type: 'line', measure: m('sum', 'receita'), filters: [{ field: 'loja', values: ['Loja Marco'] }, { field: 'data', from: '2024-02-01', to: '2024-03-15' }] });
    const d = load('loja', c);
    expect(d.points.some((p) => p.value === 0)).toBe(true);
    for (let i = 1; i < d.points.length; i++) expect(Date.parse(d.points[i]!.key) - Date.parse(d.points[i - 1]!.key)).toBe(86_400_000);
    expect(load('loja', { ...c, measure: m('avg', 'receita') }).points.some((p) => p.value === null)).toBe(true);
  });
  it('filtra por lista e por intervalo, e junta o filtro do painel', () => {
    const c = chart({ by: 'loja', filters: [{ field: 'mes', from: '2025-01-01', to: '2025-06-30' }] });
    const d = load('loja', c, [{ field: 'regiao', values: ['Sul', 'Norte'] }]);
    const want = raw('loja', 'conversao').filter((r) => String(r.mes) >= '2025-01-01' && String(r.mes) <= '2025-06-30' && ['Sul', 'Norte'].includes(String(r.regiao)));
    expect(d.total).toBe(want.reduce((n, r) => n + Number(r.compras), 0));
    expect(new Set(d.points.map((p) => p.key))).toEqual(new Set(want.map((r) => r.loja)));
    expect(load('loja', chart({ filters: [{ field: 'regiao', values: [] }] })).total).toBe(3000);
    expect(load('loja', chart({ filters: [{ field: 'regiao', values: ['nada'] }] }))).toEqual({ points: [], total: null, hidden: null });
  });
  it('valor escolhido vai como parâmetro, e campo fora do dicionário é recusado', () => {
    const s = subject('loja', 'conversao');
    const evil = "x'; DROP TABLE pedidos; --";
    const q = g.chartQuery(s, chart({ filters: [{ field: 'loja', values: [evil] }] }));
    expect(q.sql).not.toContain('DROP');
    expect(q.params).toEqual([evil]);
    for (const c of [chart({ by: evil }), chart({ measure: m('sum', evil) }), chart({ measure: m('ratio', 'compras', evil) }), chart({ filters: [{ field: evil, values: ['a'] }] }), chart({ type: 'scatter', measure2: m('avg', evil) })]) expect(() => g.chartQuery(s, c)).toThrow('dicionário');
    expect(() => g.valuesQuery(s, evil)).toThrow('dicionário');
  });
  it('reúne o excesso em "Outros" só quando a medida pode ser somada', () => {
    const c = chart({ subject: 'vendas', by: 'produto', measure: m('sum', 'quantidade') });
    const sum = load('loja', c);
    expect([sum.points.length, sum.points.at(-1)!.label, sum.hidden!.folded]).toEqual([13, 'Outros', true]);
    expect(sum.points.reduce((n, p) => n + p.value!, 0)).toBe(sum.total);
    const avg = load('loja', { ...c, measure: m('avg', 'quantidade') });
    expect([avg.points.length, avg.hidden!.folded]).toEqual([12, false]);
    expect(load('loja', { ...c, type: 'table' }).hidden).toBeNull();
    expect(sum.hidden!.all, 'a tabela de valores mostra todas').toEqual(load('loja', { ...c, type: 'table' }).points);
    const hours = load('hospital', chart({ subject: 'atendimentos', by: 'hora', measure: m('count') }));
    expect(hours.points.map((p) => p.key)).toEqual(Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')));
  });
});

describe('o que falta e orientação', () => {
  const s = () => subject('loja', 'conversao');
  it('diz o que falta', () => {
    expect(g.problem(s(), chart({}))).toBeNull();
    expect(g.problem(s(), chart({ by: null }))).toContain('Dividir por');
    expect(g.problem(s(), chart({ type: 'number', by: null }))).toBeNull();
    expect(g.problem(s(), chart({ measure: m('sum') }))).toContain('campo da medida');
    expect(g.problem(s(), chart({ measure: m('ratio', 'compras') }))).toContain('dividir');
    expect(g.problem(s(), chart({ type: 'scatter' }))).toContain('duas medidas');
    expect(g.problem(s(), chart({ type: 'scatter', measure2: m('avg') }))).toContain('vertical');
    for (const [, b] of bases) for (const x of b.subjects) expect(g.problem(x, g.startChart(x))).toBeNull();
  });
  const notes = (base: string, c: g.Chart) => g.advice(subject(base, c.subject), c, load(base, c)).join(' ');
  const vendas = (part: Partial<g.Chart>) => chart({ subject: 'vendas', measure: m('sum', 'receita'), ...part });
  it.each<[string, string, g.Chart]>([
    ['Barras comparam melhor', 'loja', chart({ type: 'line' })],
    ['uma linha', 'loja', vendas({ by: 'data', grain: 'day' })],
    ['agrupar por mês', 'loja', vendas({ type: 'line', by: 'data', grain: 'day' })],
    ['três pontos', 'loja', chart({ type: 'line', by: 'mes', grain: 'year' })],
    ['não começa no zero', 'loja', vendas({ type: 'line', by: 'data', grain: 'year' })],
    ['Com 2 pontos', 'loja', chart({ type: 'scatter', by: 'canal', measure2: m('sum', 'visitas') })],
    ['são iguais', 'loja', chart({ type: 'scatter', measure2: m('sum', 'compras') })],
    ['Use média ou mediana', 'hospital', chart({ subject: 'atendimentos', by: 'setor', measure: m('sum', 'satisfacao') })],
    ['mais de um grupo', 'streaming', chart({ subject: 'audiencia', by: 'genero', measure: m('distinct', 'assinante') })],
    ['Compare com outro', 'loja', chart({ type: 'number' })],
    ['somadas em "Outros"', 'loja', vendas({ by: 'produto' })],
    ['não pode ser somada', 'loja', vendas({ by: 'produto', measure: m('avg', 'receita') })],
  ])('comenta: %s', (hint, base, c) => expect(notes(base, c)).toContain(hint));
  it('não comenta escolhas boas', () => {
    expect(notes('loja', chart({}))).toBe('');
    expect(notes('loja', vendas({ type: 'line', by: 'data' }))).toBe('');
    expect(notes('hospital', chart({ subject: 'atendimentos', type: 'line', by: 'hora', measure: m('count') }))).toBe('');
  });
});

describe('texto e eixo', () => {
  it('formata unidade, porcentagem e números grandes', () => {
    const f = (v: number | null, x: g.Format = {}, compact = false) => g.formatValue(v, x, compact).replaceAll('\u00a0', ' ');
    expect([f(0.0924, { percent: true }), f(108264.2, { unit: 'R$' }), f(-12.5, { unit: 'R$' }), f(76919, { unit: 'min' }), f(3.666), f(83.25), f(null)]).toEqual(['9,2%', 'R$ 108.264', '-R$ 12,50', '76.919 min', '3,67', '83,3', 'sem valor']);
    expect(f(120000, { unit: 'R$' }, true)).toBe('R$ 120 mil');
  });
  it('usa porcentagem só quando a parte cabe no todo', () => {
    expect(g.formatOf(subject('loja', 'conversao'), m('ratio', 'compras', 'visitas'), 0.09)).toEqual({ percent: true });
    expect(g.formatOf(subject('loja', 'conversao'), m('ratio', 'visitas', 'compras'), 10)).toEqual({ percent: false });
    expect(g.formatOf(subject('loja', 'vendas'), m('ratio', 'receita', 'quantidade'), 0.5)).toEqual({ unit: 'R$' });
    expect(g.formatOf(subject('loja', 'vendas'), m('ratio', 'lucro', 'receita'), 0.4)).toEqual({ percent: true });
  });
  it('eixo cobre os valores em marcas redondas, e a barra parte do zero', () => {
    for (const v of [[3, 97], [98, 103], [-40, 60], [0.034, 0.181], [5], [0], [-5, -2], [99_999, 100_001]]) for (const zero of [true, false]) {
      const a = g.axis(v, zero);
      expect(a.min).toBeLessThanOrEqual(Math.min(...v));
      expect(a.max).toBeGreaterThanOrEqual(Math.max(...v));
      expect(a.ticks.length).toBeGreaterThanOrEqual(2);
      expect(a.ticks.length).toBeLessThanOrEqual(8);
      if (zero) expect(a.ticks).toContain(0);
    }
    expect(g.axis([98, 103], false).min).toBeGreaterThan(0);
  });
  it('só oferece no filtro do painel os campos comuns a todos os gráficos', () => {
    expect(g.sharedFields(bases.get('loja')!.subjects).map((f) => f.name)).toEqual(['loja', 'canal', 'regiao']);
    expect(g.sharedFields([])).toEqual([]);
  });
});

describe('desafios de análise', () => {
  it('são quinze, cinco por base, em três níveis, com ids únicos', () => {
    expect(new Set(challenges.map(([id]) => id)).size).toBe(15);
    for (const id of ids) {
      const list = challenges.filter(([, b]) => b === id);
      expect(list.map(([, , c]) => c.level)).toEqual([1, 1, 2, 2, 3]);
      expect(list.every(([x]) => x.startsWith(`${id}-analise-`))).toBe(true);
    }
  });
  it.each(challenges)('%s: tem uma resposta e um gráfico que a sustenta', (_, base, c) => {
    expect(c.options.filter((o) => o.correct)).toHaveLength(1);
    const x = g.challengeChart(c);
    expect(g.problem(subject(base, c.subject), x)).toBeNull();
    expect(load(base, x).points.length).toBeGreaterThan(1);
  });
  it.each(challenges)('%s: todo número citado confere com a base', (_, base, c) => {
    const s = subject(base, c.subject);
    const texts = [c.ask, ...c.options.flatMap((o) => [o.text, o.why])].join(' ').replaceAll('**', '');
    for (const { show, sql } of c.facts) {
      const got = runSql(dbs.get(base)!, `WITH dados AS (${s.sql.trim()}) ${sql}`).result!.rows[0]![0] as number;
      const plain = show.replace('R$ ', '').replace('%', '');
      const decimals = plain.split(',')[1]?.length ?? 0;
      const text = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(show.endsWith('%') ? got * 100 : got);
      expect(plain, `${show}: a base dá ${got}`).toBe(text);
      expect(texts, `${show} não aparece no texto`).toContain(show);
    }
    // Nenhum valor quebrado, em reais ou com milhar fica sem comprovação.
    const cited = texts.match(/R\$ \d+(?:\.\d{3})*|\d+,\d+%?|\d{1,3}(?:\.\d{3})+|\d+%/g) ?? [];
    const proven = c.facts.map((f) => f.show);
    for (const n of cited) if (n !== '3%') expect(proven.some((p) => p === n || p.endsWith(n)), `${n} sem comprovação`).toBe(true);
  });
});
