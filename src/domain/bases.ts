// Bases de treino: formato do dicionário, leitura dos CSV e criação das tabelas.
import { z } from 'zod';

const text = z.string().trim().min(1);
/** Vai direto para o SQL, então só aceita letras minúsculas, números e sublinhado. */
const name = z.string().regex(/^[a-z][a-z0-9_]*$/);

export const COLUMN_TYPES = { integer: 'inteiro', decimal: 'decimal', text: 'texto', date: 'data', datetime: 'data e hora' } as const;
export type ColumnType = keyof typeof COLUMN_TYPES;

const columnSchema = z.strictObject({
  name,
  type: z.enum(Object.keys(COLUMN_TYPES) as [ColumnType, ...ColumnType[]]),
  text,
  /** Identifica a linha. */
  key: z.literal(true).optional(),
  /** Aponta para `tabela.coluna`. */
  ref: z.string().regex(/^[a-z_]+\.[a-z_]+$/).optional(),
  /** Pode vir sem valor. */
  empty: z.literal(true).optional(),
});

export const baseSchema = z.strictObject({
  id: name,
  title: text,
  order: z.number(),
  icon: text,
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  summary: text,
  context: text,
  tables: z.array(z.strictObject({ name, row: text, columns: z.array(columnSchema).min(2) })).min(4),
  /** Defeitos propositais. `sql` devolve as linhas afetadas, e `rows` diz quantas são. */
  issues: z.array(z.strictObject({ title: text, table: name, column: name.optional(), rows: z.number().int().positive(), text, sql: text })).min(3),
  /** Visões já limpas, para montar gráficos. */
  subjects: z.array(z.strictObject({
    id: name,
    title: text,
    text,
    sql: text,
    fields: z.array(z.strictObject({
      name,
      title: text,
      /** `id` só serve para contar valores distintos. */
      kind: z.enum(['dimension', 'date', 'number', 'id']),
      unit: z.enum(['R$', 'min']).optional(),
      /** A dimensão tem ordem própria, como a hora do dia. */
      ordered: z.literal(true).optional(),
      /** Somar não faz sentido, como em uma nota. */
      additive: z.literal(false).optional(),
    })).min(3),
  })).min(1),
});

export type Base = z.infer<typeof baseSchema>;
export type BaseTable = Base['tables'][number];
export type Subject = Base['subjects'][number];
export type SubjectField = Subject['fields'][number];
export type Cell = string | number | null;

/** Lê CSV com vírgula e aspas duplas. Campo vazio vira nulo. */
export function parseCsv(source: string): { header: string[]; rows: (string | null)[][] } {
  const rows: (string | null)[][] = [];
  let row: (string | null)[] = [];
  let cell = '';
  let quoted = false;
  const endCell = () => { row.push(cell === '' ? null : cell); cell = ''; };
  for (let i = 0; i < source.length; i++) {
    const c = source[i]!;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (source[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',') endCell();
    else if (c === '\n') { endCell(); rows.push(row); row = []; }
    else if (c !== '\r') cell += c;
  }
  if (cell !== '' || row.length > 0) { endCell(); rows.push(row); }
  const [header = [], ...body] = rows;
  return { header: header.map((h) => h ?? ''), rows: body };
}

/** Linhas da tabela na ordem do dicionário, com número onde a coluna é numérica. */
export function readTable(table: BaseTable, csv: string): Cell[][] {
  const { header, rows } = parseCsv(csv);
  const names = table.columns.map((c) => c.name);
  if (header.join() !== names.join()) throw new Error(`Colunas de ${table.name} não conferem com o dicionário`);
  return rows.map((r) => table.columns.map((c, i) => {
    const v = r[i] ?? null;
    return v !== null && (c.type === 'integer' || c.type === 'decimal') ? Number(v) : v;
  }));
}

const SQL_TYPES: Record<ColumnType, string> = { integer: 'INTEGER', decimal: 'REAL', text: 'TEXT', date: 'TEXT', datetime: 'TEXT' };
/** Sem restrição de chave estrangeira: os problemas propositais incluem ligação quebrada. */
export const createTable = (t: BaseTable) => `CREATE TABLE ${t.name} (${t.columns.map((c) => `${c.name} ${SQL_TYPES[c.type]}${c.key ? ' PRIMARY KEY' : ''}`).join(', ')});`;
