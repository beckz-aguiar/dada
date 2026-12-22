import { useEffect, useMemo, useRef, useState } from 'react';
import type { Base } from '../domain/bases';
import type { CellResult } from '../domain/python';
import type { PythonChallenge, Report } from '../domain/python-challenge';
import { PythonLab, Stopped, type StopReason, type Versions } from '../python/lab';

export interface Shown {
  state: 'queued' | 'running' | 'done' | 'stopped';
  number?: number;
  result?: CellResult;
  reason?: StopReason;
  /** De antes de o Python reiniciar: continua à vista, mas as variáveis não existem mais. */
  old?: boolean;
}
export type Status = 'preparing' | 'ready' | 'running' | 'failed';

/** Fila de células do notebook. `read` devolve o código na hora de executar, ou undefined se a célula saiu. */
export function useRunner(base: Base, read: (id: string) => string | undefined) {
  const [status, setStatus] = useState<Status>('preparing');
  const [shown, setShown] = useState<Record<string, Shown>>({});
  const [checking, setChecking] = useState(false);
  const [versions, setVersions] = useState<Versions | null>(null);
  const latest = useRef(read);
  useEffect(() => { latest.current = read; });

  const api = useMemo(() => {
    let lab: PythonLab | null = null;
    let queue: string[] = [];
    let count = 0;
    /** Muda a cada reinício ou parada, para que uma espera antiga não altere a tela. */
    let turn = 0;
    let working = false;
    let prepared = false;

    const put = (id: string, s: Shown) => setShown((all) => ({ ...all, [id]: s }));
    /** Tira da fila e marca o que já foi mostrado como anterior ao reinício. */
    const settle = (lost: boolean) => {
      queue = [];
      working = false;
      turn++;
      setChecking(false);
      if (lost) count = 0;
      setShown((all) => Object.fromEntries(Object.entries(all).filter(([, s]) => s.state === 'done' || s.state === 'stopped').map(([id, s]) => [id, lost ? { ...s, old: true } : s])));
    };
    const follow = () => {
      const l = lab!;
      const { ready } = l;
      prepared = false;
      setStatus('preparing');
      ready.then(
        (v) => { if (l !== lab || ready !== l.ready) return; prepared = true; setVersions(v); setStatus(working ? 'running' : 'ready'); },
        (e: unknown) => { if (l === lab && ready === l.ready && !(e instanceof Stopped)) { settle(true); setStatus('failed'); } },
      );
    };
    const pump = async () => {
      if (working) return;
      const mine = ++turn;
      const l = lab!;
      working = true;
      while (queue.length > 0) {
        const id = queue.shift()!;
        const code = latest.current(id);
        if (!code?.trim()) { setShown(({ [id]: _, ...rest }) => rest); continue; }
        put(id, { state: 'running' });
        if (prepared) setStatus('running');
        try {
          await l.ready;
          if (mine !== turn) return;
          const number = ++count;
          put(id, { state: 'running', number });
          const result = await l.run(code, number);
          if (mine !== turn) return;
          put(id, { state: 'done', number, result });
          if (result.error) settle(false);
          if (result.error) break;
        } catch (e) {
          if (mine !== turn) return;
          if (!(e instanceof Stopped)) { settle(true); setStatus('failed'); return; }
          settle(true);
          put(id, { state: 'stopped', reason: e.reason });
          follow();
          return;
        }
      }
      working = false;
      setStatus('ready');
    };
    const run = (ids: string[]) => {
      if (!lab) return;
      const fresh = ids.filter((id) => !queue.includes(id));
      queue.push(...fresh);
      setShown((all) => ({ ...all, ...Object.fromEntries(fresh.filter((id) => all[id]?.state !== 'running').map((id) => [id, { state: 'queued' as const }])) }));
      void pump();
    };
    /** Corrige um desafio. Devolve por que parou, se parou, ou nulo se a pessoa desistiu ou saiu. */
    const check = async (cells: [number, string][], c: PythonChallenge): Promise<Report | StopReason | null> => {
      if (working || !lab) return null;
      const mine = ++turn;
      const l = lab;
      working = true;
      setChecking(true);
      if (prepared) setStatus('running');
      try {
        await l.ready;
        if (mine !== turn) return null;
        const report = await l.check(cells, c);
        if (mine !== turn) return null;
        working = false;
        setChecking(false);
        setStatus('ready');
        void pump();
        return report;
      } catch (e) {
        if (mine !== turn) return null;
        settle(true);
        if (!(e instanceof Stopped)) { setStatus('failed'); return null; }
        follow();
        return e.reason;
      }
    };
    const restart = () => { settle(true); lab!.restart(); follow(); };
    return {
      open() { lab = new PythonLab(base); follow(); },
      close() { const l = lab; lab = null; turn++; l?.close(); },
      run,
      check,
      restart,
      /** Começa do zero e executa na ordem. */
      runAll(ids: string[]) { if (count > 0 || (working && prepared)) restart(); else settle(false); run(ids); },
      stop() {
        // Ainda no preparo não há o que interromper: basta desistir da fila.
        if (!prepared) settle(false);
        else if (working) lab!.restart('cancel');
      },
      forget: (id: string) => setShown(({ [id]: _, ...rest }) => rest),
    };
  }, [base]);

  useEffect(() => { api.open(); return () => api.close(); }, [api]);
  return { ...api, status, shown, checking, versions };
}
