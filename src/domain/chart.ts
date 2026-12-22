// Regras do ambiente de gráficos: o que a pessoa escolhe, a consulta gerada, os pontos e a orientação.
import { z } from 'zod';
import type { Cell, Subject, SubjectField } from './bases';

export const CHART_TYPES = { bar: 'Barras', line: 'Linha', scatter: 'Dispersão', table: 'Tabela', number: 'Indicador' } as const;
export type ChartType = keyof typeof CHART_TYPES;
export const GRAINS = { day: 'Dia', month: 'Mês', quarter: 'Trimestre', year: 'Ano' } as const;
export type Grain = keyof typeof GRAINS;
export const OPS = { sum: 'Soma', avg: 'Média', median: 'Mediana', count: 'Contagem de linhas', distinct: 'Contagem distinta', min: 'Mínimo', max: 'Máximo', ratio: 'Razão entre somas' } as const;
export type Op = keyof typeof OPS;

const keys = <T extends string>(o: Record<T, string>) => z.enum(Object.keys(o) as [T, ...T[]]);

export const measureSchema = z.strictObject({
  op: keys(OPS),
  field: z.string().nullable(),
  /** Denominador da razão. */
  per: z.string().nullable(),
});
export type Measure = z.infer<typeof measureSchema>;

/** Lista de valores, para dimensão, ou intervalo, para data. Vazio não filtra. */
export const filterSchema = z.strictObject({ field: z.string(), values: z.array(z.string()).optional(), from: z.string().optional(), to: z.string().optional() });
export type Filter = z.infer<typeof filterSchema>;

export const chartSchema = z.strictObject({
  subject: z.string(),
  type: keys(CHART_TYPES),
  by: z.string().nullable(),
  grain: keys(GRAINS),
  measure: measureSchema,
  /** Eixo vertical da dispersão. */
  measure2: measureSchema.nullable(),
  filters: z.array(filterSchema),
});
export type Chart = z.infer<typeof chartSchema>;

export const MAX_CHARTS = 6;
export const boardSchema = z.object({
  id: z.string(),
  base: z.string(),
  title: z.string(),
  updatedAt: z.string(),
  filters: z.array(filterSchema),
  charts: z.array(z.object({ id: z.string(), title: z.string(), chart: chartSchema })).max(MAX_CHARTS),
});
export type Board = z.infer<typeof boardSchema>;

const text = z.string().trim().min(1);
export const chartChallengeSchema = z.strictObject({
  /** Nunca muda depois de publicado: o progresso aponta para ele. */
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  title: text,
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  ask: text,
  hint: text,
  /** Assunto em que a exploração começa. */
  subject: text,
  options: z.array(z.strictObject({ text, correct: z.literal(true).optional(), why: text })).min(3).max(4),
  /** Gráfico que sustenta a conclusão. */
  chart: z.strictObject({ title: text, type: keys(CHART_TYPES), by: z.string().optional(), grain: keys(GRAINS).optional(), measure: measureSchema.partial({ field: true, per: true }), measure2: measureSchema.partial({ field: true, per: true }).optional(), filters: z.array(filterSchema).optional() }),
  /** Números citados nos textos e a consulta sobre `dados` que os comprova. */
  facts: z.array(z.strictObject({ show: text, sql: text })).min(2),
});
export type ChartChallenge = z.infer<typeof chartChallengeSchema>;

const full = (m: { op: Op; field?: string | null; per?: string | null }): Measure => ({ op: m.op, field: m.field ?? null, per: m.per ?? null });
export const challengeChart = (c: ChartChallenge): Chart => ({
  subject: c.subject, type: c.chart.type, by: c.chart.by ?? null, grain: c.chart.grain ?? 'month', measure: full(c.chart.measure), measure2: c.chart.measure2 ? full(c.chart.measure2) : null, filters: c.chart.filters ?? [],
});

const numbers = (s: Subject) => s.fields.filter((f) => f.kind === 'number');
export const groupable = (s: Subject) => s.fields.filter((f) => f.kind === 'dimension' || f.kind === 'date');

/** Escolhas que já formam um gráfico, para ninguém começar da tela vazia. */
export const startChart = (s: Subject): Chart => ({
  subject: s.id, type: 'bar', by: s.fields.find((f) => f.kind === 'dimension')!.name, grain: 'month',
  measure: { op: 'sum', field: numbers(s).find((f) => f.additive !== false)!.name, per: null }, measure2: null, filters: [],
});

/** Campos que cada medida aceita. */
export const fieldsFor = (s: Subject, op: Op): SubjectField[] =>
  op === 'count' ? [] : op === 'distinct' ? s.fields.filter((f) => f.kind !== 'number') : numbers(s);

const find = (s: Subject, name: string | null) => s.fields.find((f) => f.name === name);

function measureProblem(s: Subject, m: Measure, which: string): string | null {
  if (m.op === 'count') return null;
  const ok = (name: string | null) => fieldsFor(s, m.op).some((f) => f.name === name);
  if (!ok(m.field)) return `Escolha o campo ${which}.`;
  if (m.op === 'ratio' && !ok(m.per)) return `Escolha por qual campo dividir ${which}.`;
  return null;
}

/** O que falta para montar o gráfico, ou null se está completo. */
export function problem(s: Subject, c: Chart): string | null {
  if (c.type !== 'number' && !groupable(s).some((f) => f.name === c.by)) return 'Escolha um campo em "Dividir por".';
  const first = measureProblem(s, c.measure, c.type === 'scatter' ? 'da medida horizontal' : 'da medida');
  if (first) return first;
  if (c.type !== 'scatter') return null;
  if (!c.measure2) return 'A dispersão compara duas medidas. Escolha também a medida vertical.';
  return measureProblem(s, c.measure2, 'da medida vertical');
}

/** Nome de coluna, sempre vindo do dicionário. Texto da pessoa nunca entra na consulta. */
function column(s: Subject, name: string | null): string {
  const f = find(s, name);
  if (!f) throw new Error(`Campo fora do dicionário: ${name}`);
  return f.name;
}

function groupKey(s: Subject, c: Chart): string {
  const by = column(s, c.by);
  if (find(s, by)!.kind !== 'date') return `CAST(${by} AS TEXT)`;
  switch (c.grain) {
    case 'day': return `substr(${by}, 1, 10)`;
    case 'month': return `substr(${by}, 1, 7)`;
    case 'quarter': return `substr(${by}, 1, 4) || '-T' || ((CAST(substr(${by}, 6, 2) AS INTEGER) + 2) / 3)`;
    case 'year': return `substr(${by}, 1, 4)`;
  }
}

function measureSql(s: Subject, m: Measure, key: string): string {
  const simple = (value: string) => `SELECT ${key} AS g, ${value} AS v FROM dados GROUP BY 1`;
  if (m.op === 'count') return simple('count(*)');
  const f = column(s, m.field);
  switch (m.op) {
    case 'distinct': return simple(`count(DISTINCT ${f})`);
    case 'ratio': return simple(`1.0 * sum(${f}) / nullif(sum(${column(s, m.per)}), 0)`);
    case 'median': return `SELECT g, avg(v) AS v FROM (SELECT ${key} AS g, ${f} AS v, row_number() OVER (PARTITION BY ${key} ORDER BY ${f}) AS i, count(*) OVER (PARTITION BY ${key}) AS n FROM dados WHERE ${f} IS NOT NULL) WHERE i IN ((n + 1) / 2, (n + 2) / 2) GROUP BY 1`;
    default: return simple(`${m.op}(${f})`);
  }
}

export interface Query { sql: string; params: string[] }

/** `grouped: false` calcula o total geral com a mesma regra, e não a partir dos grupos. */
export function chartQuery(s: Subject, c: Chart, extra: Filter[] = [], grouped = true): Query {
  const params: string[] = [];
  const where: string[] = [];
  for (const f of [...c.filters, ...extra]) {
    const name = column(s, f.field);
    if (f.values?.length) { where.push(`CAST(${name} AS TEXT) IN (${f.values.map(() => '?').join(', ')})`); params.push(...f.values); }
    if (f.from) { where.push(`${name} >= ?`); params.push(f.from); }
    if (f.to) { where.push(`${name} <= ?`); params.push(f.to); }
  }
  const key = grouped && c.type !== 'number' ? groupKey(s, c) : "'total'";
  const second = c.type === 'scatter' && c.measure2;
  return {
    sql: `WITH dados AS (SELECT * FROM (${s.sql.trim().replace(/;$/, '')})${where.length ? ` WHERE ${where.join(' AND ')}` : ''}),
grupos AS (SELECT DISTINCT ${key} AS g FROM dados),
m1 AS (${measureSql(s, c.measure, key)})${second ? `,\nm2 AS (${measureSql(s, second, key)})` : ''}
SELECT grupos.g, m1.v, ${second ? 'm2.v' : 'NULL'} FROM grupos LEFT JOIN m1 ON m1.g = grupos.g${second ? ' LEFT JOIN m2 ON m2.g = grupos.g' : ''} ORDER BY 1`,
    params,
  };
}

/** Valores de uma dimensão, para montar o filtro. */
export const valuesQuery = (s: Subject, field: string): Query => ({ sql: `SELECT DISTINCT CAST(${column(s, field)} AS TEXT) FROM (${s.sql.trim().replace(/;$/, '')}) ORDER BY 1`, params: [] });

export interface Point { key: string; label: string; value: number | null; value2: number | null }
export interface ChartData {
  points: Point[];
  total: number | null;
  /** Categorias que não aparecem sozinhas: somadas em "Outros" ou deixadas de fora. */
  hidden: { count: number; folded: boolean; all: Point[] } | null;
}

export const MAX_CATEGORIES = 12;
const OTHERS = 'Outros';
const additive = (m: Measure) => m.op === 'sum' || m.op === 'count';
const inOrder = (s: Subject, c: Chart) => { const f = find(s, c.by); return !!f && (f.kind === 'date' || f.ordered === true); };

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export function dateLabel(key: string, grain: Grain): string {
  const [year = '', part = '', day = ''] = key.split('-');
  const yy = year.slice(2);
  switch (grain) {
    case 'year': return year;
    case 'quarter': return `${part.slice(1)}º tri/${yy}`;
    case 'month': return `${MONTHS[Number(part) - 1]}/${yy}`;
    case 'day': return `${day}/${part}/${yy}`;
  }
}

function nextKey(key: string, grain: Grain): string {
  const [y, p, d] = key.split('-');
  const pad = (n: number) => String(n).padStart(2, '0');
  switch (grain) {
    case 'year': return String(Number(y) + 1);
    case 'quarter': return p === 'T4' ? `${Number(y) + 1}-T1` : `${y}-T${Number(p!.slice(1)) + 1}`;
    case 'month': return p === '12' ? `${Number(y) + 1}-01` : `${y}-${pad(Number(p) + 1)}`;
    case 'day': return new Date(Date.UTC(Number(y), Number(p) - 1, Number(d) + 1)).toISOString().slice(0, 10);
  }
}

/** Ordena, completa períodos sem linhas e reúne o excesso de categorias. */
export function chartData(s: Subject, c: Chart, rows: Cell[][], totals: Cell[][]): ChartData {
  const num = (v: Cell | undefined) => (typeof v === 'number' ? v : null);
  const total = num(totals[0]?.[1]);
  const isDate = find(s, c.by)?.kind === 'date';
  let points: Point[] = rows.map((r) => {
    const key = String(r[0]);
    return { key, label: isDate && c.type !== 'number' ? dateLabel(key, c.grain) : key, value: num(r[1]), value2: num(r[2]) };
  });
  if (c.type === 'number' || c.type === 'scatter') return { points, total, hidden: null };
  if (inOrder(s, c)) {
    points.sort((a, b) => (a.key < b.key ? -1 : 1));
    if (isDate && points.length > 1) {
      // Sem isto, um mês sem venda sumiria do eixo e a linha passaria direto por ele.
      const known = new Map(points.map((p) => [p.key, p]));
      const last = points.at(-1)!.key;
      const filled: Point[] = [];
      for (let k = points[0]!.key; k <= last; k = nextKey(k, c.grain)) filled.push(known.get(k) ?? { key: k, label: dateLabel(k, c.grain), value: additive(c.measure) ? 0 : null, value2: null });
      points = filled;
    }
    return { points, total, hidden: null };
  }
  points.sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity) || a.label.localeCompare(b.label, 'pt-BR'));
  if (c.type === 'table' || points.length <= MAX_CATEGORIES) return { points, total, hidden: null };
  const rest = points.slice(MAX_CATEGORIES);
  const all = points;
  const folded = additive(c.measure);
  points = points.slice(0, MAX_CATEGORIES);
  if (folded) points.push({ key: '\u0000outros', label: OTHERS, value: rest.reduce((n, p) => n + (p.value ?? 0), 0), value2: null });
  return { points, total, hidden: { count: rest.length, folded, all } };
}

const title = (s: Subject, name: string | null) => find(s, name)?.title ?? '?';
export function measureName(s: Subject, m: Measure): string {
  switch (m.op) {
    case 'count': return 'Quantidade de linhas';
    case 'distinct': return `${title(s, m.field)}: valores distintos`;
    case 'ratio': return `${title(s, m.field)} ÷ ${title(s, m.per)}`;
    case 'sum': return title(s, m.field);
    default: return `${title(s, m.field)}: ${OPS[m.op].toLowerCase()}`;
  }
}
export function chartTitle(s: Subject, c: Chart): string {
  const name = c.type === 'scatter' && c.measure2 ? `${measureName(s, c.measure)} e ${measureName(s, c.measure2)}` : measureName(s, c.measure);
  if (c.type === 'number' || !c.by) return name;
  const by = find(s, c.by);
  return `${name}, por ${by?.kind === 'date' ? GRAINS[c.grain].toLowerCase() : title(s, c.by).toLowerCase()}`;
}

export interface Format { unit?: 'R$' | 'min'; percent?: boolean }
/** A razão vira porcentagem quando o todo contém a parte, o que se vê pelo total. */
export function formatOf(s: Subject, m: Measure, total: number | null): Format {
  const unit = find(s, m.field)?.unit;
  if (m.op === 'count' || m.op === 'distinct') return {};
  if (m.op !== 'ratio') return { unit };
  const per = find(s, m.per)?.unit;
  if (unit !== per) return { unit: per ? undefined : unit };
  return { percent: total !== null && Math.abs(total) <= 1 };
}
export function formatValue(v: number | null, { unit, percent }: Format, compact = false): string {
  if (v === null) return 'sem valor';
  const n = percent ? v * 100 : v;
  const size = Math.abs(n);
  const short = compact && size >= 10_000;
  const digits = short ? 1 : percent ? 1 : unit === 'R$' ? (size >= 1000 ? 0 : 2) : Number.isInteger(n) || size >= 1000 ? 0 : size < 10 ? 2 : 1;
  const out = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: digits, minimumFractionDigits: compact || Number.isInteger(n) ? 0 : digits, ...(short ? { notation: 'compact' } : {}) }).format(n);
  return percent ? `${out}%` : unit === 'R$' ? (out.startsWith('-') ? `-R$ ${out.slice(1)}` : `R$ ${out}`) : unit ? `${out} ${unit}` : out;
}

/** Marcas redondas do eixo. Barras sempre partem do zero. */
export function axis(values: number[], zero: boolean, steps = 4): { min: number; max: number; ticks: number[] } {
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (zero || (lo >= 0 && lo <= hi * 0.5)) { lo = Math.min(0, lo); hi = Math.max(0, hi); }
  if (lo === hi) { hi += Math.abs(hi) || 1; }
  const raw = (hi - lo) / steps;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((x) => x * power).find((x) => x >= raw * 0.999)!;
  const from = Math.floor(lo / step + 1e-9);
  const to = Math.ceil(hi / step - 1e-9);
  const ticks = Array.from({ length: to - from + 1 }, (_, i) => Number(((from + i) * step).toPrecision(12)));
  return { min: ticks[0]!, max: ticks.at(-1)!, ticks };
}

/** Comentários sobre a leitura. Nunca impedem a escolha. */
export function advice(s: Subject, c: Chart, data: ChartData): string[] {
  const out: string[] = [];
  const by = find(s, c.by);
  const byDate = by?.kind === 'date';
  const n = data.points.length;
  const measures = c.type === 'scatter' && c.measure2 ? [c.measure, c.measure2] : [c.measure];
  if (c.type === 'line' && by && !inOrder(s, c)) out.push(`A linha sugere continuidade, mas ${by.title.toLowerCase()} não tem ordem: a subida ou a queda depende só de como as categorias foram arrumadas. Barras comparam melhor.`);
  if (c.type === 'bar' && byDate && n > 36) out.push(`São ${n} barras. Para ver a tendência ao longo do tempo, uma linha ou um período maior deixa a leitura mais simples.`);
  if (c.type === 'line' && byDate && c.grain === 'day' && n > 120) out.push('Por dia, a oscilação esconde a tendência. Experimente agrupar por mês.');
  if (c.type === 'line' && n > 0 && n < 3) out.push('Com menos de três pontos não há tendência para ver. Um período menor ou barras funcionam melhor.');
  if (c.type === 'line') {
    const known = data.points.flatMap((p) => p.value ?? []);
    if (known.length > 1 && axis(known, false).min > 0) out.push('O eixo vertical não começa no zero, então a variação parece maior do que é. Confira os números.');
  }
  if (c.type === 'scatter' && n > 0 && n < 5) out.push(`Com ${n} ${n === 1 ? 'ponto' : 'pontos'}, qualquer desenho parece um padrão. Divida por um campo com mais valores.`);
  if (c.type === 'scatter' && c.measure2 && JSON.stringify(c.measure) === JSON.stringify(c.measure2)) out.push('As duas medidas são iguais, então os pontos formam uma reta perfeita que não informa nada.');
  for (const m of measures) if (m.op === 'sum' && find(s, m.field)?.additive === false) out.push(`Somar ${title(s, m.field).toLowerCase()} cresce com a quantidade de linhas e não diz se o valor é alto ou baixo. Use média ou mediana.`);
  if (c.type !== 'number' && c.measure.op === 'distinct' && n > 1) out.push('O mesmo item pode aparecer em mais de um grupo, então a soma dos grupos pode passar do total.');
  if (c.type === 'number' && c.measure.op !== 'count') out.push('Um número sozinho não diz se é bom ou ruim. Compare com outro período ou grupo.');
  if (data.hidden) out.push(data.hidden.folded
    ? `Para caber na leitura, ${data.hidden.count} categorias menores foram somadas em "Outros". A tabela mostra todas.`
    : `Aparecem as ${MAX_CATEGORIES} maiores, e ${data.hidden.count} ficaram de fora. Esta medida não pode ser somada em "Outros". A tabela mostra todas.`);
  return out;
}

/** Filtros do painel que servem para este assunto. */
export const fitting = (s: Subject, filters: Filter[]) => filters.filter((f) => groupable(s).some((x) => x.name === f.field));
export const active = (f: Filter) => Boolean(f.values?.length || f.from || f.to);
/** Campos presentes em todos os assuntos, para o filtro comum. */
export function sharedFields(subjects: Subject[]): SubjectField[] {
  const [first, ...rest] = subjects;
  return first ? groupable(first).filter((f) => rest.every((s) => s.fields.some((x) => x.name === f.name && x.kind === f.kind))) : [];
}
