// Regras do ambiente de SQL: formato dos desafios, comparação de resultados e mensagens de erro.
import { z } from 'zod';
import type { BaseTable, Cell } from './bases';

export const LEVELS = [
  { title: 'Básico', xp: 10 },
  { title: 'Intermediário', xp: 15 },
  { title: 'Avançado', xp: 20 },
] as const;

const text = z.string().trim().min(1);

export const sqlChallengeSchema = z.strictObject({
  /** Nunca muda depois de publicado: o progresso aponta para ele. */
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  title: text,
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  ask: text,
  /** Colunas do resultado, na ordem pedida. */
  columns: z.array(text).min(1),
  /** Colunas que definem a ordem das linhas, a partir de 1. Sem isto, qualquer ordem vale. */
  order: z.array(z.number().int().positive()).min(1).optional(),
  /** Casas decimais pedidas. Resultado sem arredondar também é aceito. */
  decimals: z.number().int().min(0).max(6).optional(),
  hints: z.array(text).min(1).max(3),
  solution: text,
  why: text,
});
export type SqlChallenge = z.infer<typeof sqlChallengeSchema>;

export interface SqlResult {
  columns: string[];
  rows: Cell[][];
  /** Pode ser maior que `rows`, que é limitado. */
  total: number;
}

const number = (v: Cell) => (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v);

export function same(a: Cell, b: Cell, decimals?: number): boolean {
  const [x, y] = [number(a), number(b)];
  if (typeof x !== 'number' || typeof y !== 'number') return x === y;
  const gap = Math.abs(x - y);
  return gap <= 1e-9 * Math.max(1, Math.abs(x)) || (decimals !== undefined && gap <= 0.50001 * 10 ** -decimals);
}

/** Linhas esperadas que não têm par, contando repetição. Textos e nulos agrupam; números toleram diferença. */
export function unmatched(expected: Cell[][], got: Cell[][], decimals?: number): number {
  const bucket = (row: Cell[]) => JSON.stringify(row.map((v) => (typeof number(v) === 'number' ? 0 : [v])));
  const free = new Map<string, Cell[][]>();
  for (const row of got) {
    const k = bucket(row);
    if (free.has(k)) free.get(k)!.push(row);
    else free.set(k, [row]);
  }
  let missing = 0;
  for (const row of expected) {
    const options = free.get(bucket(row)) ?? [];
    const i = options.findIndex((o) => row.every((v, c) => same(v, o[c]!, decimals)));
    if (i < 0) missing++;
    else options.splice(i, 1);
  }
  return missing;
}

const plural = (n: number, one: string, many: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? one : many}`;
const lines = (n: number) => plural(n, 'linha', 'linhas');
export const list = (names: string[]) => names.map((n) => `\`${n}\``).join(', ').replace(/, ([^,]*)$/, ' e $1');

/** Compara com o resultado esperado. Devolve null se confere, ou a diferença em palavras, sem revelar a solução. */
export function difference(expected: SqlResult, got: SqlResult, { order, decimals }: Pick<SqlChallenge, 'order' | 'decimals'> = {}): string | null {
  const [want, have] = [expected.columns.length, got.columns.length];
  if (have !== want) {
    const gap = Math.abs(want - have);
    return `Seu resultado tem ${plural(have, 'coluna', 'colunas')}, e o pedido são ${want}. ${have < want ? `Falta${gap > 1 ? 'm' : ''} ${gap}` : `Há ${gap} a mais`}.`;
  }
  if (got.total !== expected.total) {
    const distinct = new Set(got.rows.map((r) => JSON.stringify(r)));
    const repeated = got.total > expected.total && got.rows.length === got.total && distinct.size === expected.total;
    const hint = repeated ? 'Há linhas repetidas. Veja se uma junção multiplicou as linhas.' : got.total > expected.total ? 'Falta algum filtro ou agrupamento?' : 'Algum filtro ou junção pode estar tirando linhas demais.';
    return `Seu resultado tem ${lines(got.total)}, e o esperado ${expected.total === 1 ? 'é 1' : `são ${expected.total.toLocaleString('pt-BR')}`}. ${hint}`;
  }
  const missing = unmatched(expected.rows, got.rows, decimals);
  if (missing === 0) {
    if (!order) return null;
    const sorted = expected.rows.every((row, i) => order.every((c) => same(row[c - 1]!, got.rows[i]![c - 1]!, decimals)));
    return sorted ? null : 'As linhas estão certas, mas fora da ordem pedida.';
  }
  const column = (r: SqlResult, c: number) => r.rows.map((row) => [row[c]!]);
  const fits = (from: number, to: number) => unmatched(column(expected, to), column(got, from), decimals) === 0;
  const all = expected.columns.map((_, i) => i);
  const wrong = all.filter((i) => !fits(i, i));
  if (wrong.length === 0) return `Cada coluna tem os valores certos, mas eles não estão combinados como deveriam em ${lines(missing)}. Confira a junção ou o agrupamento.`;
  if (wrong.length > 1 && wrong.every((i) => wrong.some((j) => fits(i, j)))) return 'Os valores aparecem, mas as colunas estão em outra ordem. Siga a ordem do enunciado.';
  return `A quantidade de linhas confere, mas há valores divergentes em ${list(wrong.map((i) => got.columns[i]!))}.`;
}

/** Caminho no SQLite para funções comuns em outros bancos. */
const FUNCTIONS: Record<string, string> = {
  date_trunc: "Para o mês, use `strftime('%Y-%m', coluna)`. Para o primeiro dia do mês, `date(coluna, 'start of month')`.",
  now: "Use `datetime('now')`. Nas bases de treino, prefira uma data fixa: os dados não chegam até hoje.",
  getdate: "Use `datetime('now')`. Nas bases de treino, prefira uma data fixa: os dados não chegam até hoje.",
  curdate: "Use `date('now')`. Nas bases de treino, prefira uma data fixa: os dados não chegam até hoje.",
  year: "Use `strftime('%Y', coluna)`, que devolve texto.",
  month: "Use `strftime('%m', coluna)`, que devolve texto, como '03'.",
  day: "Use `strftime('%d', coluna)`, que devolve texto, como '05'.",
  hour: "Use `strftime('%H', coluna)`, que devolve texto, como '08'.",
  date_part: "Use `strftime('%Y', coluna)`, trocando `%Y` pela parte desejada: `%m` é o mês, e `%d`, o dia.",
  datepart: "Use `strftime('%Y', coluna)`, trocando `%Y` pela parte desejada: `%m` é o mês, e `%d`, o dia.",
  date_format: "Use `strftime('%Y-%m', coluna)`: o formato vem primeiro.",
  to_char: "Use `strftime('%Y-%m', coluna)`: o formato vem primeiro.",
  to_date: 'As datas das bases já são textos no formato ano-mês-dia. Compare direto ou use `date(coluna)`.',
  datediff: 'Use `julianday(fim) - julianday(inicio)`, que devolve a diferença em dias.',
  dateadd: "Use `date(coluna, '+7 days')`.",
  date_add: "Use `date(coluna, '+7 days')`.",
  date_sub: "Use `date(coluna, '-7 days')`.",
  left: 'Use `substr(coluna, 1, 3)` para os três primeiros caracteres.',
  right: 'Use `substr(coluna, -3)` para os três últimos caracteres.',
  len: 'Use `length(coluna)`.',
  isnull: 'Use `coalesce(coluna, valor)`.',
  nvl: 'Use `coalesce(coluna, valor)`.',
  safe_divide: 'Use `a * 1.0 / nullif(b, 0)`.',
  split_part: 'Combine `instr` e `substr` para separar o texto.',
  stddev: 'O SQLite não traz desvio padrão. Calcule a partir de `avg(x * x)` e `avg(x)`, com `sqrt`.',
  median: 'O SQLite não traz mediana. Ordene com `ROW_NUMBER()` e fique com a linha do meio.',
  regexp_replace: 'Use `replace(texto, de, para)`, sem expressão regular.',
};

/** Trechos de outros bancos que o SQLite recusa por sintaxe, na ordem em que são procurados. */
const SYNTAX: [RegExp, string][] = [
  [/\bselect\s+top\b/i, '`TOP` é do SQL Server. Aqui, use `LIMIT 10` no fim da consulta.'],
  [/\bfetch\s+first\b/i, 'Aqui, use `LIMIT 10` no fim da consulta no lugar de `FETCH FIRST`.'],
  [/\bilike\b/i, '`ILIKE` é do PostgreSQL. Aqui, `LIKE` já ignora maiúsculas e minúsculas, exceto em letras com acento.'],
  [/::\s*\w+/, 'A conversão com `::` é do PostgreSQL. Aqui, use `CAST(coluna AS INTEGER)`.'],
  [/\bextract\s*\(/i, "`EXTRACT` não existe no SQLite. Use `strftime('%Y', coluna)` para o ano ou `'%m'` para o mês."],
  [/\binterval\b/i, "`INTERVAL` não existe no SQLite. Para somar dias, use `date(coluna, '+7 days')`."],
  [/\bqualify\b/i, '`QUALIFY` não existe no SQLite. Calcule a função de janela em uma CTE e filtre com `WHERE` fora dela.'],
  [/\bdistinct\s+on\b/i, '`DISTINCT ON` é do PostgreSQL. Aqui, use `ROW_NUMBER()` em uma CTE e fique com a linha 1.'],
  [/^\s*truncate\b/i, 'Aqui, use `DELETE FROM tabela` no lugar de `TRUNCATE`.'],
  [/^\s*(show|describe|desc)\b/i, 'Este comando não existe no SQLite. As tabelas e colunas estão no dicionário, ao lado do editor.'],
  [/\bdate\s+'/i, "`DATE '2025-01-01'` não existe no SQLite. Escreva só o texto: `'2025-01-01'`."],
];

/** Tira comentários e o conteúdo dos textos, para não confundir dado com comando. */
const skeleton = (sql: string) => sql.replace(/--[^\n]*|\/\*[\s\S]*?\*\//g, ' ').replace(/'(?:[^']|'')*'/g, "''");

function distance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row.push(Math.min(prev[j]! + 1, row[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    prev = row;
  }
  return prev[b.length]!;
}
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export function closest(name: string, options: string[]): string | undefined {
  const [best] = options.map((o) => ({ o, d: distance(plain(name), plain(o)) })).sort((a, b) => a.d - b.d);
  return best && best.d <= Math.max(1, Math.floor(name.length / 3)) ? best.o : undefined;
}

/** Explica em português os erros mais comuns. A mensagem original é mostrada à parte. */
export function explainError(message: string, sql: string, tables: BaseTable[]): string {
  const code = skeleton(sql);
  const foreign = SYNTAX.find(([pattern]) => pattern.test(code))?.[1];
  const names = tables.map((t) => t.name);
  // Algumas funções de outros bancos falham antes de o SQLite chegar ao nome delas.
  const called = Object.keys(FUNCTIONS).find((name) => new RegExp(`\\b${name}\\s*\\(`, 'i').test(code));
  const missing = (name: string, hint?: string) => `A função \`${name.toUpperCase()}\` não existe no SQLite, usado neste ambiente. ${hint ?? 'Confira se o nome está certo ou se ela é de outro banco.'}`;
  let m: RegExpMatchArray | null;

  if ((m = message.match(/^no such function: (.+)$/))) {
    return missing(m[1]!, FUNCTIONS[m[1]!.toLowerCase()]);
  }
  if ((m = message.match(/^no such table: (.+)$/))) {
    const near = closest(m[1]!, names);
    return `Não há tabela chamada \`${m[1]}\` nesta base. ${near ? `Você quis dizer \`${near}\`?` : `As tabelas são ${list(names)}.`}`;
  }
  if ((m = message.match(/^no such column: (.+)$/)) || (m = message.match(/^table \S+ has no column named (.+)$/))) {
    const full = m[1]!;
    if (foreign && /^(date|interval)$/i.test(full)) return foreign;
    if (called && /^(year|quarter|month|week|day|hour|minute|second)$/i.test(full)) return missing(called, FUNCTIONS[called]);
    const name = full.split('.').at(-1)!;
    const home = tables.filter((t) => t.columns.some((c) => c.name === name)).map((t) => t.name);
    const near = closest(name, [...new Set(tables.flatMap((t) => t.columns.map((c) => c.name)))]);
    const hint = home.length > 0
      ? `Existe \`${name}\` em ${list(home)}. Veja se a tabela está no \`FROM\` e se o apelido é o certo.`
      : near ? `Você quis dizer \`${near}\`? Confira o dicionário.` : 'Confira os nomes no dicionário. Textos vão entre aspas simples.';
    return `A coluna \`${full}\` não foi encontrada. ${hint}`;
  }
  if ((m = message.match(/^ambiguous column name: (.+)$/))) return `Mais de uma tabela tem a coluna \`${m[1]}\`. Diga de qual ela vem, como em \`${tableWith(tables, m[1]!)}.${m[1]!.split('.').at(-1)}\`.`;
  if (foreign && /syntax error|unrecognized token/.test(message)) return foreign;
  if (called && /syntax error/.test(message)) return missing(called, FUNCTIONS[called]);
  if ((m = message.match(/^near "([\s\S]*)": syntax error$/))) {
    const word = m[1]!;
    if (/^(from|where|group|order|having|limit)$/i.test(word) && new RegExp(`,\\s*${word}\\b`, 'i').test(code)) return `Há uma vírgula sobrando antes de \`${word.toUpperCase()}\`.`;
    if (/^from$/i.test(word) && /\bcase\b/i.test(code) && (code.match(/\bcase\b/gi)?.length ?? 0) > (code.match(/\bend\b/gi)?.length ?? 0)) return 'Falta o `END` que fecha o `CASE`.';
    const first = code.trim().split(/\W/)[0] ?? '';
    const command = word.toLowerCase() === first.toLowerCase() ? closest(word, ['SELECT', 'WITH', 'INSERT', 'UPDATE', 'DELETE', 'CREATE']) : undefined;
    if (command && command.toLowerCase() !== word.toLowerCase()) return `\`${word}\` não é um comando. Você quis dizer \`${command}\`?`;
    return `Há um erro de escrita perto de \`${word}\`. Confira vírgulas, parênteses e a ordem das cláusulas: \`SELECT\`, \`FROM\`, \`WHERE\`, \`GROUP BY\`, \`HAVING\`, \`ORDER BY\`, \`LIMIT\`.`;
  }
  if (/^incomplete input/.test(message)) return 'A consulta terminou antes da hora. Veja se falta fechar um parêntese ou completar a última cláusula.';
  if ((m = message.match(/^unrecognized token: "(['"])/))) return 'Há aspas abertas que não foram fechadas.';
  if (/^unrecognized token/.test(message)) return 'Há um caractere que o SQL não reconhece. Confira o trecho citado na mensagem original.';
  if (/^misuse of window function/.test(message)) return 'Função de janela precisa de `OVER (...)` e não pode ser usada no `WHERE`. Calcule em uma CTE e filtre fora dela.';
  if (/^misuse of aggregate/.test(message)) return 'Função de agregação, como `COUNT` ou `SUM`, não pode ser usada no `WHERE` nem dentro de outra agregação. Para filtrar grupos, use `HAVING`.';
  if (/HAVING/.test(message)) return '`HAVING` filtra grupos, então precisa de `GROUP BY` ou de uma agregação. Para filtrar linhas, use `WHERE`.';
  if ((m = message.match(/^wrong number of arguments to function (\w+)/))) return `A função \`${m[1]!.toUpperCase()}\` recebeu uma quantidade errada de valores entre os parênteses.`;
  if (/do not have the same number of result columns/.test(message)) return 'As consultas unidas precisam devolver a mesma quantidade de colunas.';
  if ((m = message.match(/^sub-select returns (\d+) columns/))) return `A subconsulta devolve ${m[1]} colunas onde só cabe uma.`;
  if (/^no tables specified/.test(message)) return 'Falta dizer de qual tabela vêm os dados: complete com `FROM tabela`.';
  if (/(ORDER|GROUP) BY term out of range/.test(message)) return 'O número usado no `ORDER BY` ou `GROUP BY` é maior que a quantidade de colunas do `SELECT`.';
  if (/^UNIQUE constraint failed/.test(message)) return 'Já existe uma linha com esse identificador, e ele não pode se repetir.';
  if ((m = message.match(/^table (\S+) has (\d+) columns but (\d+) values/))) return `A tabela \`${m[1]}\` tem ${m[2]} colunas, mas foram informados ${m[3]} valores.`;
  if ((m = message.match(/^(?:table|view) (\S+) already exists/))) return `Já existe \`${m[1]}\` na cópia de treino. Use outro nome ou restaure a base.`;
  if (/out of memory|too big|memory access/i.test(message)) return 'O resultado ficou grande demais para a memória do ambiente. Reduza com `WHERE` ou `LIMIT`.';
  return 'O banco recusou a consulta. A mensagem original, em inglês, diz o motivo.';
}

const tableWith = (tables: BaseTable[], column: string) => tables.find((t) => t.columns.some((c) => c.name === column))?.name ?? 'tabela';
