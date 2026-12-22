import initSqlJs, { type Database } from 'sql.js';
import wasm from 'sql.js/dist/sql-wasm.wasm?url&inline';
import type { Base, Cell } from '../domain/bases';
import type { Query } from '../domain/chart';
import type { SqlChallenge } from '../domain/sql';
import { prepare, runSql, type CheckResult, type RunResult } from './engine';

export type Request =
  | { kind: 'open'; base: Pick<Base, 'tables'>; csv: Record<string, string> }
  | { kind: 'reset' }
  | { kind: 'run'; sql: string }
  /** Consulta gerada para gráfico, com valores à parte. */
  | { kind: 'query'; queries: Query[] }
  | { kind: 'check'; sql: string; challenge: Pick<SqlChallenge, 'solution' | 'order' | 'decimals'> };
export type Reply = { ok: true; value: RunResult | CheckResult | Cell[][][] | null } | { ok: false; error: string };

const QUERY_ROWS = 5_000;

let ready: ReturnType<typeof prepare>;
let db: Database;

async function handle(r: Request): Promise<RunResult | CheckResult | Cell[][][] | null> {
  switch (r.kind) {
    case 'open': {
      // A página local não pode buscar arquivos, então o motor vem embutido no código.
      const binary = Uint8Array.from(atob(wasm.slice(wasm.indexOf(',') + 1)), (c) => c.charCodeAt(0));
      const SQL = await initSqlJs({ wasmBinary: binary.buffer, useOldExtensionFunctions: false } as Parameters<typeof initSqlJs>[0]);
      ready = prepare(SQL, r.base, r.csv);
      db = ready.open();
      return null;
    }
    case 'reset': db.close(); db = ready.open(); return null;
    case 'run': return runSql(db, r.sql);
    case 'query': return r.queries.map((q) => runSql(db, q.sql, QUERY_ROWS, q.params).result?.rows ?? []);
    case 'check': return ready.check(r.challenge, r.sql);
  }
}

self.onmessage = (e: MessageEvent<Request>) => {
  handle(e.data).then(
    (value) => self.postMessage({ ok: true, value } satisfies Reply),
    (x: unknown) => self.postMessage({ ok: false, error: x instanceof Error ? x.message : String(x) } satisfies Reply),
  );
};
