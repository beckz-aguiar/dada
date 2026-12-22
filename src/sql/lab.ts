// Conversa com o worker: um pedido por vez, com cancelamento e tempo máximo.
import { loadCsv } from '../content';
import type { Base, Cell } from '../domain/bases';
import type { Query } from '../domain/chart';
import type { SqlChallenge } from '../domain/sql';
import type { CheckResult, RunResult } from './engine';
import SqlWorker from './worker?worker&inline';
import type { Reply, Request } from './worker';

export const TIMEOUT_MS = 10_000;

/** A consulta foi interrompida, e a cópia de treino voltou ao original. */
export class Interrupted extends Error {
  constructor(readonly reason: 'cancel' | 'timeout') { super(reason); }
}

export class SqlLab {
  private worker!: Worker;
  private ready!: Promise<unknown>;
  private stop: ((e: Error) => void) | null = null;
  private closed = false;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly base: Base) { this.start(); }

  private start() {
    const worker = new SqlWorker();
    this.worker = worker;
    this.ready = Promise.all(this.base.tables.map(async (t) => [t.name, await loadCsv(this.base.id, t.name)] as const))
      .then((csv) => {
        // Interrompido antes de os dados chegarem: outro worker já assumiu.
        if (worker !== this.worker) throw new Interrupted('cancel');
        return this.ask({ kind: 'open', base: { tables: this.base.tables }, csv: Object.fromEntries(csv) });
      });
    this.ready.catch(() => {});
  }

  private ask(request: Request): Promise<unknown> {
    const { worker } = this;
    return new Promise((resolve, reject) => {
      this.stop = reject;
      worker.onmessage = (e: MessageEvent<Reply>) => { this.stop = null; if (e.data.ok) resolve(e.data.value); else reject(new Error(e.data.error)); };
      worker.onerror = (e) => { this.stop = null; reject(new Error(e.message)); };
      worker.postMessage(request);
    });
  }

  private interrupt(reason: 'cancel' | 'timeout') {
    const { stop } = this;
    this.stop = null;
    this.worker.terminate();
    if (!this.closed) this.start();
    stop?.(new Interrupted(reason));
  }

  /** O tempo só conta depois que a base abriu. */
  private async timed(request: Request): Promise<unknown> {
    await this.ready;
    const timer = setTimeout(() => this.interrupt('timeout'), TIMEOUT_MS);
    try { return await this.ask(request); } finally { clearTimeout(timer); }
  }

  run = (sql: string) => this.timed({ kind: 'run', sql }) as Promise<RunResult>;
  check = (challenge: SqlChallenge, sql: string) =>
    this.timed({ kind: 'check', sql, challenge: { solution: challenge.solution, order: challenge.order, decimals: challenge.decimals } }) as Promise<CheckResult>;
  /** Vários gráficos pedem ao mesmo tempo, e o worker atende um por vez. */
  query = (queries: Query[]) => {
    const job = this.queue.then(() => this.timed({ kind: 'query', queries }) as Promise<Cell[][][]>);
    this.queue = job.catch(() => {});
    return job;
  };
  reset = () => this.timed({ kind: 'reset' }) as Promise<null>;
  cancel = () => this.interrupt('cancel');
  close() { this.closed = true; this.interrupt('cancel'); }
}
