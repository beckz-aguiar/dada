import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { drawSchema, exerciseSchema, LEVELS, placementSchema, trailSchema, type Exercise, type PlacementQuestion, type TrailVariations } from '../src/domain/content';
import { pythonChallengeSchema } from '../src/domain/python-challenge';
import { blanks } from '../src/domain/exercise';
import { missionSchema } from '../src/domain/git/mission';
import { build } from '../src/domain/variation';
import { seeded } from './seeded';

const dir = new URL('../src/content/trilhas/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.yaml'));
const trails = files.map((f) => ({ f, raw: parse(readFileSync(new URL(f, dir), 'utf8')) }));

/** Opções visíveis ao mesmo tempo não podem se repetir: a tela as usa como chave. */
function options(ex: Exercise): string[][] {
  switch (ex.type) {
    case 'choice': return [[ex.correct, ...ex.wrong]];
    case 'multi': return [[...ex.correct, ...ex.wrong]];
    case 'order': return [ex.items];
    case 'match': return [ex.pairs.map((p) => p[0]), ex.pairs.map((p) => p[1])];
    case 'sort': return [Object.values(ex.groups).flat()];
    case 'fill': return [];
    case 'spot': return [];
  }
}

describe.each(trails)('trilha $f', ({ raw }) => {
  const parsed = trailSchema.safeParse(raw);
  it('segue o esquema', () => {
    expect(parsed.error?.issues ?? []).toEqual([]);
  });
  if (!parsed.success) return;
  const trail = parsed.data;

  it('tem visual interativo e conceito em cada lição', () => {
    for (const l of trail.lessons) {
      expect(l.steps.some((s) => s.widget), l.id).toBe(true);
      expect(l.steps.some((s) => s.concept), l.id).toBe(true);
    }
  });
  it('tem exercícios consistentes', () => {
    for (const l of trail.lessons) {
      expect(new Set(l.exercises.map((e) => e.id)).size, l.id).toBe(l.exercises.length);
      expect(new Set(l.exercises.map((e) => e.type)).size, `${l.id}: variedade`).toBeGreaterThanOrEqual(3);
      for (const ex of l.exercises) {
        const at = `${l.id}/${ex.id}`;
        for (const list of options(ex)) expect(new Set(list).size, at).toBe(list.length);
        if (ex.type === 'spot') expect(ex.errorLine, at).toBeLessThanOrEqual(ex.lines.length);
        if (ex.type === 'fill') {
          expect(blanks(ex.text).length, at).toBeGreaterThan(0);
          for (const x of ex.extra) expect(blanks(ex.text), at).not.toContain(x);
        }
        if (ex.type === 'sort') expect(Object.keys(ex.groups).length, at).toBeGreaterThan(1);
      }
    }
  });
});

const placement = new URL('../src/content/triagem/', import.meta.url);
const questionsOf = (f: string): PlacementQuestion[] => (readdirSync(placement).includes(f) ? parse(readFileSync(new URL(f, placement), 'utf8')) : []);
describe('níveis e triagem', () => {
  it('toda triagem pertence a uma trilha com níveis, e o contrário', () => {
    expect(readdirSync(placement).sort()).toEqual(trails.filter(({ raw }) => raw.lessons[0].level).map((t) => t.f).sort());
  });
  it.each(trails)('$f: todas as lições têm nível, em ordem, ou nenhuma tem', ({ raw }) => {
    const levels = raw.lessons.map((l: { level?: string }) => LEVELS.indexOf(l.level as never));
    if (levels.every((n: number) => n < 0)) return;
    expect(levels.every((n: number) => n >= 0)).toBe(true);
    expect(levels).toEqual([...levels].sort());
    expect(new Set(levels).size).toBeGreaterThan(1);
  });
  it.each(readdirSync(placement))('%s: duas perguntas próprias por lição, menos no último nível', (f) => {
    const list = placementSchema.array().parse(questionsOf(f));
    const { raw } = trails.find((t) => t.f === f)!;
    const last = raw.lessons.at(-1).level;
    expect(list.map((q) => q.lesson)).toEqual(raw.lessons.filter((l: { level: string }) => l.level !== last).flatMap((l: { id: string }) => [l.id, l.id]));
    expect(list.length).toBeLessThanOrEqual(12);
    expect(new Set(list.map((q) => q.id)).size).toBe(list.length);
    const vars = parse(readFileSync(new URL(`../src/content/variacoes/${f}`, import.meta.url), 'utf8')) as TrailVariations;
    const used = [...raw.lessons.flatMap((l: { exercises: Exercise[] }) => l.exercises), ...Object.values(vars).flat()].map((e) => e.q);
    for (const q of list) {
      expect(new Set([q.correct, ...q.wrong, 'Não sei']).size, q.id).toBe(5);
      expect(used, q.id).not.toContain(q.q);
    }
  });
});

const variations = new URL('../src/content/variacoes/', import.meta.url);
describe.each(readdirSync(variations))('variações de %s', (f) => {
  const file = parse(readFileSync(new URL(f, variations), 'utf8')) as TrailVariations;
  const trail = trails.find((t) => t.f === f)!.raw;
  it('cobrem todas as lições da trilha, com três ou mais cada', () => {
    expect(Object.keys(file)).toEqual(trail.lessons.map((l: { id: string }) => l.id));
    for (const [id, list] of Object.entries(file)) {
      expect(list.length, id).toBeGreaterThanOrEqual(3);
      expect(new Set(list.map((v) => v.id)).size, id).toBe(list.length);
    }
  });
  it.each(Object.entries(file).flatMap(([id, list]) => list.map((v) => [`${id}/${v.id}`, v] as const)))('%s é clara em 200 sorteios', (_, v) => {
    const { vars, calc, when, ...exercise } = v;
    expect(drawSchema.safeParse({ vars, calc, when }).error?.issues ?? []).toEqual([]);
    const random = seeded(7);
    const texts = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const ex = build(v, random);
      expect(exerciseSchema.safeParse(ex).error?.issues ?? []).toEqual([]);
      const text = JSON.stringify(ex);
      expect(text).not.toMatch(/undefined|NaN|(?<!\{)\{[\p{L}_][\p{L}\d_.]*(:\w+)?\}(?!\})/u);
      texts.add(text);
    }
    if (vars) expect(texts.size, 'o sorteio precisa variar').toBeGreaterThan(2);
    expect(exercise.type).toBeTruthy();
  });
});

it('o exemplo de triagem do guia de conteúdo é uma pergunta de verdade', () => {
  const guide = readFileSync(new URL('../docs/GUIA-DE-CONTEUDO.md', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
  expect(parse(guide.match(/```yaml\n(- id: t1\n[\s\S]*?)```/)![1]!)).toEqual(questionsOf('fundamentos.yaml').slice(0, 1));
});

it('o exemplo de desafio de SQL do guia de conteúdo é um desafio de verdade', () => {
  const guide = readFileSync(new URL('../docs/GUIA-DE-CONTEUDO.md', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
  const [example] = parse(guide.match(/```yaml\n(- id: loja-pedidos-por-status[\s\S]*?)```/)![1]!);
  const real = parse(readFileSync(new URL('../src/content/desafios-sql/loja.yaml', import.meta.url), 'utf8')) as { id: string }[];
  expect(example).toEqual(real.find((c) => c.id === example.id));
});

it('o exemplo de desafio de gráficos do guia de conteúdo é um desafio de verdade', () => {
  const guide = readFileSync(new URL('../docs/GUIA-DE-CONTEUDO.md', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
  const [example] = parse(guide.match(/```yaml\n(- id: loja-analise-[\s\S]*?)```/)![1]!);
  const real = parse(readFileSync(new URL('../src/content/desafios-graficos/loja.yaml', import.meta.url), 'utf8')) as { id: string }[];
  expect(example).toEqual(real.find((c) => c.id === example.id));
});

it('o exemplo de desafio de Python do guia de conteúdo é um desafio de verdade', () => {
  const guide = readFileSync(new URL('../docs/GUIA-DE-CONTEUDO.md', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
  const [example] = parse(guide.match(/```yaml\n(- id: hospital-python-[\s\S]*?)```/)![1]!);
  expect(pythonChallengeSchema.safeParse(example).error?.issues ?? []).toEqual([]);
  const real = parse(readFileSync(new URL('../src/content/desafios-python/hospital.yaml', import.meta.url), 'utf8')) as { id: string }[];
  expect(example).toEqual(real.find((c) => c.id === example.id));
});

it('o exemplo de missão de Git do guia de conteúdo é uma missão de verdade', () => {
  const guide = readFileSync(new URL('../docs/GUIA-DE-CONTEUDO.md', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
  const [example] = parse(guide.match(/```yaml\n(- id: git-[\s\S]*?)```/)![1]!);
  expect(missionSchema.safeParse(example).error?.issues ?? []).toEqual([]);
  const real = parse(readFileSync(new URL('../src/content/missoes-git/1-basico.yaml', import.meta.url), 'utf8')) as { id: string }[];
  expect(example).toEqual(real.find((m) => m.id === example.id));
});

it('os exemplos de variação do guia de conteúdo funcionam', () => {
  const guide = readFileSync(new URL('../docs/GUIA-DE-CONTEUDO.md', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
  const section = guide.slice(guide.indexOf('\n## Variações\n'), guide.indexOf('\n## Bases de treino\n'));
  const examples = [...section.matchAll(/```yaml\n([\s\S]+?)```/g)].flatMap((m) => Object.values(parse(m[1]!) as TrailVariations).flat());
  expect(examples).toHaveLength(2);
  for (const v of examples) {
    const { vars, calc, when } = v;
    expect(drawSchema.safeParse({ vars, calc, when }).error?.issues ?? []).toEqual([]);
    const random = seeded(3);
    for (let i = 0; i < 200; i++) expect(exerciseSchema.safeParse(build(v, random)).error?.issues ?? []).toEqual([]);
  }
});

it('não repete id de trilha nem de lição', () => {
  const ids = trails.flatMap(({ raw }) => [raw.id, ...raw.lessons.map((l: { id: string }) => l.id)]);
  expect(new Set(ids).size).toBe(ids.length);
});

/** Termo que uma pergunta só pode usar depois de explicado na própria trilha. Ao criar lição, acrescente os dela. */
const TERMS: Record<string, string[]> = {
  fundamentos: ['identificador', 'célula', 'CSV', 'extraiu', 'contagem distinta', 'latência', 'vazão', 'janela', 'microlote', 'contrato de dados', 'requisito', 'API', 'JSON', 'XML', 'PostgreSQL', 'MySQL', 'metadado', 'esquema', 'schema-on-read', 'transaç', 'por coluna', 'governança', 'glossário', 'linhagem', 'acurado', 'lakehouse'],
  sql: ['DESC', 'LIMIT', 'HAVING', 'IS NULL', '<>', 'CROSS JOIN', 'RANK', 'DENSE_RANK', 'COALESCE', 'AVG', 'acumulado', 'DISTINCT', 'PARTITION BY', 'BETWEEN', 'LIKE', 'WITH', 'ROW_NUMBER', 'LAG', 'LEAD', 'PRECEDING', '100.0', 'EXPLAIN', 'Seq Scan', 'Rows Removed', 'índice'],
  engenharia: ['API', 'JSON', 'warehouse', 'mascar', 'chave substituta', 'chave natural', 'floco de neve', 'modelo estrela', 'binário', 'colunar', 'Avro', 'MERGE', 'data_ref', 'backfill', 'idempot'],
  bi: ['KPI', 'descritiva', 'diagnóstica', 'preditiva', 'prescritiva', 'pizza', 'ângulos', 'histograma', 'camada semântica'],
  powerbi: ['DAX', 'segmentador', 'matriz', 'bidirecional', 'CALCULATE', 'SAMEPERIODLASTYEAR', 'DIVIDE', 'SUMX', 'DirectQuery'],
  github: ['git status', 'git diff', 'git log', 'git clone', 'README', 'switch', '-c ', 'pytest', 'gatilho', 'fork', 'rebase', '.gitignore'],
  python: ['KeyError', '.get(', 'if n >', 'sort_values', 'read_csv', 'iloc', 'coerce', 'NaN', 'isna', 'validate', 'len(', 'TypeError', 'float', 'upper', 'elif', 'append', 'melt', 'pivot_table', 'aggfunc', 'dayfirst', '%d', 'to_period', 'day_name', 'usecols', 'nrows', 'dtype', 'chunksize', 'category', 'return', 'raise', 'except', 'assert', 'AssertionError', 'ZeroDivisionError', 'ValueError', 'requirements.txt', 'ambiente virtual'],
  estatistica: ['Q1', 'Q3', 'IQR', 'cauda', 'viés', 'população', 'erro padrão', 'estatisticamente significativ', 'tamanho do efeito', 'valor-p', 'tipo II'],
  ciencia: ['regressão', 'classificação', 'agrupamento', 'variância', 'correlação', 'Anscombe', 'normaliz', 'valor-p', 'métrica de proteção', 'falsos positivos', 'treino'],
  ml: ['underfitting', 'logística', 'K-means', 'PCA', 'fit', 'predict', 'score', 'coeficientes', 'polinômio', 'falso positivo', 'verdadeiro negativo', 'F1', 'acurácia', 'sortear'],
};
/** Partes de um texto em que o plural ou a flexão muda a palavra explicada. */
const SAME: Record<string, RegExp> = { extraiu: /extra(iu|ção|ir)/i, 'if n >': /for \w+ in .{1,25} if \w+ >/, 'falsos positivos': /falsos? positivos?/i, ângulos: /ângulos?/i, DESC: /\bDESC\b/, RANK: /\bRANK\b/, AVG: /\bAVG\b/, fit: /\bfit\b/, F1: /\bF1\b/, API: /\bAPI\b/, PCA: /\bPCA\b/, XML: /\bXML\b/, DISTINCT: /\bDISTINCT\b/, WITH: /\bWITH\b/, LIKE: /\bLIKE\b/, LAG: /\bLAG\b/, LEAD: /\bLEAD\b/, índice: /índices?\b(?! d)/i, fork: /\bfork\b/i };
/** Textos que os visuais prontos mostram e que não estão no YAML. */
const SHOWN: Record<string, string> = { charts: 'histograma', overfit: 'polinômio' };

describe.each(trails)('$f: explicar antes de cobrar', ({ f, raw }) => {
  const variations = parse(readFileSync(new URL(`../src/content/variacoes/${f}`, import.meta.url), 'utf8')) as TrailVariations;
  const has = (text: string, term: string) => (SAME[term] ?? { test: (t: string) => t.toLowerCase().includes(term.toLowerCase()) }).test(text);
  const flat = (v: unknown) => JSON.stringify(v).replaceAll('\\"', '"');
  it.each(TERMS[raw.id]!)('%s', (term) => {
    let taught = '';
    let asked = false;
    for (const l of raw.lessons) {
      taught += flat(l.steps) + l.steps.map((s: { widget?: { kind: string } }) => SHOWN[s.widget?.kind ?? ''] ?? '').join(' ');
      for (const e of [...l.exercises, ...(variations[l.id] ?? []), ...questionsOf(f).filter((q) => q.lesson === l.id)]) {
        if (!has(flat(e), term)) continue;
        asked = true;
        expect(has(taught, term), `${l.id}/${e.id} usa "${term}" antes de explicar`).toBe(true);
      }
    }
    expect(asked, `nenhuma pergunta usa "${term}"; tire da lista`).toBe(true);
  });
});
