import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { refsOf } from '../domain/git/commands';
import { lanes } from '../domain/git/graph';
import { has, knownTips, missing, ordered, reach, type Repo } from '../domain/git/repo';

const COL = 20;
const PAD = 18;

/** Quantos commits separam a branch atual da remota. */
function distance(r: Repo): string {
  if (!has(r.tracking, r.head)) return `A branch ${r.head} ainda não foi enviada ao remoto.`;
  const [ahead, behind] = [missing(r, r.branches[r.head]!, r.tracking[r.head]!).length, missing(r, r.tracking[r.head]!, r.branches[r.head]!).length];
  const n = (k: number) => `${k} ${k === 1 ? 'commit' : 'commits'}`;
  if (!ahead && !behind) return `Você está na ${r.head}, igual à última versão conhecida do remoto.`;
  return `Você está na ${r.head}, com ${[ahead && `${n(ahead)} para enviar`, behind && `${n(behind)} para integrar`].filter(Boolean).join(' e ')}.`;
}

/** Commits do mais novo para o mais antigo. O desenho acompanha as linhas da lista, que diz o mesmo em texto. */
export function History({ repo }: { repo: Repo }) {
  const rows = useMemo(() => {
    const list = ordered(repo, reach(repo, ...knownTips(repo))).reverse();
    const main = ['main', ...Object.keys(repo.branches), ...Object.keys(repo.tracking)];
    return lanes(list, [...(repo.branches.main ? [repo.branches.main] : []), ...main.flatMap((b) => [repo.branches[b], repo.tracking[b]].filter((x) => x !== undefined))]);
  }, [repo]);
  const at = new Map(rows.map((r, i) => [r.commit.id, { ...r, i }]));
  const x = (lane: number) => PAD + lane * COL;
  // A linha cresce quando as etiquetas não cabem lado a lado, então a posição de cada ponto vem da lista.
  const list = useRef<HTMLOListElement>(null);
  const [middle, setMiddle] = useState<number[]>([]);
  useLayoutEffect(() => {
    const measure = () => setMiddle([...list.current!.children].map((li) => (li as HTMLElement).offsetTop + (li as HTMLElement).offsetHeight / 2));
    measure();
    const seen = new ResizeObserver(measure);
    seen.observe(list.current!);
    return () => seen.disconnect();
  }, [rows]);
  const y = (i: number) => middle[i] ?? 0;
  const wide = x(Math.max(...rows.map((r) => r.lane))) + PAD;
  const tip = repo.branches[repo.head];
  return (
    <section className="panel" aria-label="Histórico">
      <h2>Histórico</h2>
      <p className="muted" role="status">{distance(repo)}</p>
      <div className="history" tabIndex={0} role="group" aria-label="Commits, do mais novo para o mais antigo">
        <svg width={wide} height={y(rows.length - 1) + PAD} aria-hidden>
          {rows.flatMap((r, i) => r.commit.parents.map((p, n) => {
            const to = at.get(p);
            if (!to) return null;
            const [x1, y1, x2, y2] = [x(r.lane), y(i), x(to.lane), y(to.i)];
            // O desvio fica junto do commit em que a linha se separa ou se junta.
            const bend = (from: number, end: number) => `C${x1} ${from + (end - from) * 0.6} ${x2} ${from + (end - from) * 0.4} ${x2} ${end}`;
            const d = x1 === x2 ? `M${x1} ${y1}V${y2}` : n > 0 ? `M${x1} ${y1}${bend(y1, y(i + 1))}V${y2}` : `M${x1} ${y1}V${y(to.i - 1)}${bend(y(to.i - 1), y2)}`;
            return <path key={`${r.commit.id}-${p}`} className={`l${(n > 0 ? to.lane : r.lane) % 2}`} d={d} />;
          }))}
          {rows.map((r, i) => <circle key={r.commit.id} className={`l${r.lane % 2}${r.commit.id === tip ? ' now' : ''}`} cx={x(r.lane)} cy={y(i)} r={6.5} />)}
        </svg>
        <ol ref={list}>{rows.map(({ commit: c }) => {
          const refs = refsOf(repo, c.id);
          const [title] = c.message.split('\n');
          return (
            <li key={c.id} style={{ paddingLeft: wide }}>
              {refs.length > 0 && <div className="refs"><span className="sr">Aqui estão: </span>{refs.map((r) => (r.startsWith('HEAD') ? <em key={r} className="you">{repo.head} (você)</em> : <em key={r} className={r.startsWith('origin/') ? 'far' : undefined}>{r}</em>))}</div>}
              <div><b title={c.message}>{title}</b></div>
              <small><code>{c.id}</code> · {c.author}<span className="sr">{c.parents.length === 0 ? ', o primeiro commit' : c.parents.length === 1 ? `, veio de ${c.parents[0]}` : `, juntou ${c.parents.join(' e ')}`}</span></small>
            </li>
          );
        })}</ol>
      </div>
    </section>
  );
}
