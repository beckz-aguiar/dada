import { Fragment, useEffect, useMemo, useState } from 'react';
import type { Exercise } from '../domain/content';
import { blanks, fillParts, shuffle, shuffleAway, type Answer } from '../domain/exercise';

interface Props<T extends Exercise['type']> {
  ex: Extract<Exercise, { type: T }>;
  locked: boolean;
  onAnswer: (a: Answer | null) => void;
}

/** Depois de verificar, marca a opção certa e a errada escolhida. */
const mark = (locked: boolean, picked: boolean, right: boolean) => (!locked ? '' : right ? 'right' : picked ? 'wrong' : 'off');

function Choice({ ex, locked, onAnswer }: Props<'choice'>) {
  const options = useMemo(() => shuffle([ex.correct, ...ex.wrong]), [ex]);
  const [picked, setPicked] = useState<string | null>(null);
  const pick = (o: string) => { setPicked(o); onAnswer(o); };
  useEffect(() => {
    if (locked) return;
    const onKey = (e: KeyboardEvent) => { const o = options[Number(e.key) - 1]; if (o) pick(o); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  return (
    <div className="options" role="group" aria-label="Opções">
      {options.map((o, i) => (
        <button key={o} className={`option ${mark(locked, picked === o, o === ex.correct)}`} aria-pressed={picked === o} disabled={locked} onClick={() => pick(o)}>
          <kbd>{i + 1}</kbd><span>{o}</span>
        </button>
      ))}
    </div>
  );
}

function Multi({ ex, locked, onAnswer }: Props<'multi'>) {
  const options = useMemo(() => shuffle([...ex.correct, ...ex.wrong]), [ex]);
  const [picked, setPicked] = useState<string[]>([]);
  const toggle = (o: string) => {
    const next = picked.includes(o) ? picked.filter((x) => x !== o) : [...picked, o];
    setPicked(next);
    onAnswer(next.length ? next : null);
  };
  return (
    <>
      <p className="tip">Marque todas as que servirem.</p>
      <div className="options">
        {options.map((o) => (
          <button key={o} role="checkbox" aria-checked={picked.includes(o)} className={`option ${mark(locked, picked.includes(o), ex.correct.includes(o))}`} disabled={locked} onClick={() => toggle(o)}>
            <i className="check" aria-hidden /><span>{o}</span>
          </button>
        ))}
      </div>
    </>
  );
}

function Order({ ex, locked, onAnswer }: Props<'order'>) {
  const pool = useMemo(() => shuffleAway(ex.items), [ex]);
  const [seq, setSeq] = useState<string[]>([]);
  const change = (next: string[]) => { setSeq(next); onAnswer(next.length === ex.items.length ? next : null); };
  return (
    <>
      <p className="tip">Toque na ordem certa. Toque de novo para devolver.</p>
      <ol className="sequence">
        {ex.items.map((_, i) => {
          const v = seq[i];
          return <li key={i} className={v ? '' : 'empty'}>{v && <button className={`chip ${locked ? (v === ex.items[i] ? 'right' : 'wrong') : ''}`} disabled={locked} onClick={() => change(seq.filter((x) => x !== v))}>{v}</button>}</li>;
        })}
      </ol>
      <div className="bank">
        {pool.map((o) => <button key={o} className="chip" disabled={locked || seq.includes(o)} onClick={() => change([...seq, o])}>{o}</button>)}
      </div>
    </>
  );
}

function Match({ ex, locked, onAnswer }: Props<'match'>) {
  const left = useMemo(() => shuffle(ex.pairs.map((p) => p[0])), [ex]);
  const right = useMemo(() => shuffle(ex.pairs.map((p) => p[1])), [ex]);
  const solution = useMemo(() => Object.fromEntries(ex.pairs), [ex]);
  const [active, setActive] = useState<string | null>(left[0] ?? null);
  const [pairs, setPairs] = useState<Record<string, string>>({});
  const change = (next: Record<string, string>) => {
    setPairs(next);
    onAnswer(Object.keys(next).length === ex.pairs.length ? next : null);
  };
  const pickLeft = (l: string) => {
    if (pairs[l]) { const { [l]: _, ...rest } = pairs; change(rest); }
    setActive(l);
  };
  const pickRight = (r: string) => {
    const owner = Object.keys(pairs).find((k) => pairs[k] === r);
    if (owner) { const { [owner]: _, ...rest } = pairs; change(rest); setActive(owner); return; }
    if (!active) return;
    const next = { ...pairs, [active]: r };
    change(next);
    setActive(left.find((l) => !next[l]) ?? null);
  };
  const n = (l: string) => left.indexOf(l) + 1;
  const state = (l: string) => (locked && pairs[l] ? (pairs[l] === solution[l] ? 'right' : 'wrong') : '');
  return (
    <>
      <p className="tip">Escolha à esquerda e depois o par à direita.</p>
      <div className="match">
        <div>{left.map((l) => <button key={l} className={`option ${state(l)}`} aria-pressed={active === l} disabled={locked} onClick={() => pickLeft(l)}><kbd>{n(l)}</kbd><span>{l}</span></button>)}</div>
        <div>{right.map((r) => {
          const owner = Object.keys(pairs).find((k) => pairs[k] === r);
          return <button key={r} className={`option ${owner ? `paired ${state(owner)}` : ''}`} aria-label={owner ? `${r}, ligado a ${owner}` : r} disabled={locked} onClick={() => pickRight(r)}><kbd>{owner ? n(owner) : ''}</kbd><span>{r}</span></button>;
        })}</div>
      </div>
    </>
  );
}

function Fill({ ex, locked, onAnswer }: Props<'fill'>) {
  const answers = useMemo(() => blanks(ex.text), [ex]);
  const parts = useMemo(() => fillParts(ex.text), [ex]);
  const bank = useMemo(() => shuffle([...answers, ...ex.extra]), [answers, ex]);
  /** Guarda a posição no banco, porque a mesma palavra pode aparecer duas vezes. */
  const [slots, setSlots] = useState<(number | null)[]>(() => answers.map(() => null));
  const change = (next: (number | null)[]) => {
    setSlots(next);
    onAnswer(next.every((v) => v !== null) ? next.map((v) => bank[v]!) : null);
  };
  const put = (i: number) => { const at = slots.indexOf(null); if (at >= 0) change(slots.map((v, k) => (k === at ? i : v))); };
  return (
    <>
      <p className="tip">Toque nas palavras para preencher as lacunas.</p>
      <div className="code fill-text">
        {parts.map((p, i) => {
          const v = slots[i];
          return (
            <Fragment key={i}>
              {p}
              {i < answers.length && (
                <button className={`slot ${locked && v != null ? (bank[v] === answers[i] ? 'right' : 'wrong') : ''}`} disabled={locked || v == null} aria-label={v == null ? `Lacuna ${i + 1} vazia` : `Lacuna ${i + 1}: ${bank[v]}`} onClick={() => change(slots.map((x, k) => (k === i ? null : x)))}>
                  {v == null ? '\u00a0' : bank[v]}
                </button>
              )}
            </Fragment>
          );
        })}
      </div>
      <div className="bank">
        {bank.map((o, i) => <button key={i} className="chip mono" disabled={locked || slots.includes(i)} onClick={() => put(i)}>{o}</button>)}
      </div>
    </>
  );
}

function Spot({ ex, locked, onAnswer }: Props<'spot'>) {
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <>
      <p className="tip">Toque na linha.</p>
      <div className="spot" role="group" aria-label="Linhas">
        {ex.lines.map((l, i) => (
          <button key={i} className={mark(locked, picked === i + 1, i + 1 === ex.errorLine)} aria-pressed={picked === i + 1} disabled={locked} onClick={() => { setPicked(i + 1); onAnswer(i + 1); }}>
            <span>{i + 1}</span><code>{l}</code>
          </button>
        ))}
      </div>
    </>
  );
}

function Sort({ ex, locked, onAnswer }: Props<'sort'>) {
  const groups = Object.keys(ex.groups);
  const items = useMemo(() => shuffle(Object.values(ex.groups).flat()), [ex]);
  const [placed, setPlaced] = useState<Record<string, string>>({});
  const put = (item: string, group: string) => {
    const next = { ...placed, [item]: group };
    setPlaced(next);
    onAnswer(Object.keys(next).length === items.length ? next : null);
  };
  return (
    <div className="sort">
      {items.map((item) => (
        <div key={item} className="sort-row" role="group" aria-label={item}>
          <span>{item}</span>
          <div>
            {groups.map((g) => <button key={g} className={`chip ${mark(locked, placed[item] === g, ex.groups[g]!.includes(item))}`} aria-pressed={placed[item] === g} disabled={locked} onClick={() => put(item, g)}>{g}</button>)}
          </div>
        </div>
      ))}
    </div>
  );
}

export function ExerciseInput({ ex, locked, onAnswer }: { ex: Exercise; locked: boolean; onAnswer: (a: Answer | null) => void }) {
  const rest = { locked, onAnswer };
  switch (ex.type) {
    case 'choice': return <Choice ex={ex} {...rest} />;
    case 'multi': return <Multi ex={ex} {...rest} />;
    case 'order': return <Order ex={ex} {...rest} />;
    case 'match': return <Match ex={ex} {...rest} />;
    case 'fill': return <Fill ex={ex} {...rest} />;
    case 'spot': return <Spot ex={ex} {...rest} />;
    case 'sort': return <Sort ex={ex} {...rest} />;
  }
}
