// Desafios de Python: formato e comparação da resposta com a da solução.
import { z } from 'zod';
import type { Cell } from './bases';
import { errorSchema, explainPython, type CellError } from './python';
import { difference, same, unmatched } from './sql';

const text = z.string().trim().min(1);

export const ANSWERS = { number: 'um número', text: 'um texto', list: 'uma lista', table: 'uma tabela' } as const;
export type AnswerKind = keyof typeof ANSWERS;

export const pythonChallengeSchema = z.strictObject({
  /** Nunca muda depois de publicado: o progresso aponta para ele. */
  id: z.string().regex(/^[a-z]+-python-[a-z0-9-]+$/),
  title: text,
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  ask: text,
  /** Tabelas que a primeira célula já abre. */
  tables: z.array(text).min(1),
  /** O que `resposta` precisa guardar. */
  answer: z.enum(Object.keys(ANSWERS) as [AnswerKind, ...AnswerKind[]]),
  /** Só em tabela: colunas na ordem pedida. As primeiras podem vir no índice. */
  columns: z.array(text).min(1).optional(),
  /** Cobra a ordem: `true` em lista, ou as colunas que a definem, a partir de 1, em tabela. */
  order: z.union([z.literal(true), z.array(z.number().int().positive()).min(1)]).optional(),
  /** Casas decimais pedidas. Resultado sem arredondar também é aceito. */
  decimals: z.number().int().min(0).max(6).optional(),
  hints: z.array(text).min(1).max(3),
  solution: text,
  why: text,
}).superRefine((c, ctx) => {
  const fail = (message: string) => ctx.addIssue({ code: 'custom', message });
  if ((c.answer === 'table') !== Boolean(c.columns)) fail('`columns` vale só para tabela, e tabela precisa dele');
  if (c.order === true && c.answer !== 'list') fail('`order: true` vale só para lista');
  if (Array.isArray(c.order) && (!c.columns || c.order.some((o) => o > c.columns!.length))) fail('`order` aponta para colunas da tabela');
});
export type PythonChallenge = z.infer<typeof pythonChallengeSchema>;

const cell = z.union([z.string(), z.number(), z.boolean(), z.null()]);
const answerSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('value'), name: z.string(), value: cell }),
  z.object({ kind: z.literal('list'), name: z.string(), values: z.array(cell), total: z.number() }),
  /** As primeiras `index` colunas vieram do índice. */
  z.object({ kind: z.literal('table'), name: z.string(), index: z.number(), columns: z.array(z.string()), rows: z.array(z.array(cell)), total: z.number() }),
  z.object({ kind: z.literal('other'), name: z.string() }),
]);
export type Answer = z.infer<typeof answerSchema>;

export const reportSchema = z.object({
  cell: z.number().nullable(),
  error: errorSchema.nullable(),
  stale: z.boolean(),
  answer: answerSchema.nullable(),
  expected: answerSchema,
});
export type Report = z.infer<typeof reportSchema>;

type Raw = z.infer<typeof cell>;
/** Em Python, o texto "5" não é o número 5. A marca impede que a comparação os iguale. */
const strict = (v: Raw): Cell => (typeof v === 'string' ? `"${v}` : typeof v === 'boolean' ? `b${v}` : v);
const loose = (v: Raw): Cell => (typeof v === 'boolean' ? String(v) : v);

const items = (n: number) => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'item' : 'itens'}`;
const TYPED = 'Os valores conferem, mas o tipo não: há número guardado como texto, ou texto no lugar de número.';

function kindOf(a: Answer): string {
  if (a.kind === 'value') return a.value === null ? 'sem valor' : typeof a.value === 'number' ? ANSWERS.number : typeof a.value === 'boolean' ? 'verdadeiro ou falso' : ANSWERS.text;
  if (a.kind === 'list') return a.name === 'Series' ? 'uma coluna do pandas' : ANSWERS.list;
  return a.kind === 'table' ? ANSWERS.table : `um valor do tipo \`${a.name}\``;
}

function wrongKind(want: AnswerKind, got: Answer): string {
  if (got.kind === 'value' && got.value === null) return '`resposta` ficou sem valor. Alguns comandos, como `append` e `sort`, mudam a lista e não devolvem nada.';
  const tip = (want === 'number' || want === 'text') && got.kind === 'list' && got.total === 1 ? ' Ela tem um valor só: pegue-o pela posição, como em `.iloc[0]` ou `[0]`.'
    : want === 'number' && got.kind === 'value' && typeof got.value === 'string' && /^\s*-?\d+([.,]\d+)?\s*%?$/.test(got.value) ? ' Guarde o número, sem transformar em texto.'
      : want === 'list' && got.kind === 'table' ? ' Escolha uma coluna, como em `tabela["nome"]`.'
        : '';
  return `\`resposta\` guarda ${kindOf(got)}, e o pedido é ${ANSWERS[want]}.${tip}`;
}

function compareList(want: Extract<Answer, { kind: 'list' }>, got: Extract<Answer, { kind: 'list' }>, c: PythonChallenge): string | null {
  if (got.total !== want.total) {
    const repeated = got.total > want.total && new Set(got.values.map((v) => JSON.stringify(v))).size === want.total;
    return `Sua lista tem ${items(got.total)}, e o esperado ${want.total === 1 ? 'é 1' : `são ${want.total.toLocaleString('pt-BR')}`}. ${repeated ? 'Há itens repetidos.' : got.total > want.total ? 'Falta algum filtro?' : 'Algum filtro pode estar tirando itens demais.'}`;
  }
  const rows = (a: typeof want, as: typeof strict) => a.values.map((v) => [as(v)]);
  const missing = unmatched(rows(want, strict), rows(got, strict), c.decimals);
  if (missing > 0) return unmatched(rows(want, loose), rows(got, loose), c.decimals) === 0 ? TYPED : `A quantidade confere, mas ${missing === 1 ? '1 item não é o esperado' : `${items(missing)} não são os esperados`}.`;
  return c.order && !want.values.every((v, i) => same(strict(v), strict(got.values[i]!), c.decimals)) ? 'Os itens estão certos, mas fora da ordem pedida.' : null;
}

function compareTable(want: Extract<Answer, { kind: 'table' }>, got: Extract<Answer, { kind: 'table' }>, c: PythonChallenge): string | null {
  const columns = c.columns!;
  // O índice só conta quando falta uma coluna sem ele, como no resultado de um groupby.
  const cut = (a: typeof want) => (a.columns.length - a.index === columns.length || (a.columns.length !== columns.length && a.name !== 'Series') ? a.index : 0);
  const shape = (a: typeof want, as: typeof strict) => { const k = cut(a); return { columns: a.columns.slice(k), rows: a.rows.map((r) => r.slice(k).map(as)), total: a.total }; };
  const rule = { order: c.order === true ? undefined : c.order, decimals: c.decimals };
  const gap = difference(shape(want, strict), shape(got, strict), rule);
  return gap && difference(shape(want, loose), shape(got, loose), rule) === null ? TYPED : gap;
}

/** Diz o que não confere, sem mostrar a resposta. Nulo quando está certo. */
export function compareAnswer(c: PythonChallenge, want: Answer, got: Answer): string | null {
  if (c.answer === 'table') return got.kind === 'table' && want.kind === 'table' ? compareTable(want, got, c) : wrongKind('table', got);
  if (c.answer === 'list') return got.kind === 'list' && want.kind === 'list' ? compareList(want, got, c) : wrongKind('list', got);
  if (got.kind !== 'value' || want.kind !== 'value' || typeof got.value !== (c.answer === 'number' ? 'number' : 'string')) return wrongKind(c.answer, got);
  if (same(strict(want.value), strict(got.value), c.decimals)) return null;
  if (typeof got.value === 'string' && typeof want.value === 'string') {
    const near = (s: string) => s.trim().toLocaleLowerCase('pt-BR');
    return near(got.value) === near(want.value) ? 'Está quase: confira maiúsculas e espaços. Guarde o texto como aparece na tabela.' : `"${got.value.slice(0, 80)}" não é o texto esperado. Confira os filtros e a conta que levam a ele.`;
  }
  const [w, g] = [want.value as number, got.value as number];
  const percent = [100, 0.01].some((k) => same(w, g * k, c.decimals));
  return `${g.toLocaleString('pt-BR', { maximumFractionDigits: 6 })} não é o número esperado. ${percent ? 'Confira se o pedido é em porcentagem ou em proporção.' : 'Confira os filtros e a conta que levam a ele.'}`;
}

/** O que dizer depois de conferir. Nulo quando está certo. */
export function judge(c: PythonChallenge, r: Report, files: string[]): { text: string; error?: CellError } | null {
  const scratch = 'A correção executa suas células do zero, de cima para baixo.';
  if (r.error) {
    const where = r.error.line ? `Erro na célula ${r.cell}, linha ${r.error.line}.` : `Erro na célula ${r.cell}.`;
    const why = r.stale ? `\`${r.error.name}\` ainda está na memória do notebook, mas nenhuma célula cria essa variável antes deste ponto. Escreva de novo a linha que a cria.` : explainPython(r.error, files);
    return { text: `${scratch} ${where}\n\n${why}`, error: r.error };
  }
  if (!r.answer) return { text: r.stale ? `${scratch} A variável \`resposta\` ainda está na memória do notebook, mas nenhuma célula a cria.` : `Falta guardar ${ANSWERS[c.answer]} em uma variável chamada \`resposta\`.` };
  const gap = compareAnswer(c, r.expected, r.answer);
  return gap === null ? null : { text: gap };
}

/** Células com que o desafio começa. */
export const startCode = (c: PythonChallenge): string[] => [
  ['import pandas as pd', '', ...c.tables.map((t) => `${t} = pd.read_csv("${t}.csv")`), ...(c.tables.length === 1 ? [`${c.tables[0]}.head()`] : [])].join('\n'),
  '# Guarde o resultado em uma variável chamada resposta\n',
];
