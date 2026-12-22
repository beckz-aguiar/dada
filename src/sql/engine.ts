// SQLite na memória. Roda dentro do worker, no app, e direto nos testes.
import type { Database, SqlJsStatic } from 'sql.js';
import { createTable, readTable, type Base, type Cell } from '../domain/bases';
import { difference, type SqlChallenge, type SqlResult } from '../domain/sql';

export const MAX_ROWS = 500;
/** Linhas guardadas para comparar com a solução. */
const CHECK_ROWS = 5_000;

export interface RunResult {
  /** Último comando que devolveu tabela. */
  result: SqlResult | null;
  /** Comandos executados. */
  commands: number;
  /** Linhas incluídas, alteradas ou apagadas. */
  changed: number;
  ms: number;
}
export type CheckResult = RunResult & { difference: string | null };

const cell = (v: unknown): Cell => (v instanceof Uint8Array ? '(binário)' : (v as Cell));
const changes = (db: Database) => db.exec('SELECT total_changes()')[0]!.values[0]![0] as number;

export function runSql(db: Database, sql: string, limit = MAX_ROWS, params: string[] = []): RunResult {
  const start = performance.now();
  const before = changes(db);
  let result: SqlResult | null = null;
  let commands = 0;
  for (const statement of db.iterateStatements(sql)) {
    commands++;
    if (params.length) statement.bind(params);
    const columns = statement.getColumnNames();
    const rows: Cell[][] = [];
    let total = 0;
    while (statement.step()) if (++total <= limit) rows.push(statement.get().map(cell));
    if (columns.length > 0) result = { columns, rows, total };
  }
  return { result, commands, changed: changes(db) - before, ms: performance.now() - start };
}

/** Base pronta para abrir cópias: a de treino e as descartáveis da correção. */
export function prepare(SQL: SqlJsStatic, base: Pick<Base, 'tables'>, csv: Record<string, string>) {
  const source = new SQL.Database();
  source.run('BEGIN');
  for (const t of base.tables) {
    source.run(createTable(t));
    const insert = source.prepare(`INSERT INTO ${t.name} VALUES (${t.columns.map(() => '?').join()})`);
    for (const r of readTable(t, csv[t.name]!)) insert.run(r);
    insert.free();
    // Sem índice nas ligações, uma subconsulta correta pode passar do tempo máximo.
    for (const c of t.columns) if (c.ref) source.run(`CREATE INDEX ${t.name}_${c.name} ON ${t.name} (${c.name})`);
  }
  source.run('COMMIT');
  source.run('ANALYZE');
  const bytes = source.export();
  source.close();
  const open = () => new SQL.Database(bytes);
  const inCopy = (sql: string) => {
    const db = open();
    try { return runSql(db, sql, CHECK_ROWS); } finally { db.close(); }
  };
  return {
    open,
    check(challenge: Pick<SqlChallenge, 'solution' | 'order' | 'decimals'>, sql: string): CheckResult {
      const got = inCopy(sql);
      if (!got.result) return { ...got, difference: 'Sua consulta não devolveu uma tabela. Termine com um `SELECT` que mostre a resposta.' };
      const found = difference(inCopy(challenge.solution).result!, got.result, challenge);
      return { ...got, result: { ...got.result, rows: got.result.rows.slice(0, MAX_ROWS) }, difference: found };
    },
  };
}
