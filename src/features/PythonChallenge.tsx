import { ArrowLeft } from 'lucide-react';
import { useRef, useState } from 'react';
import { findPythonChallenge } from '../content';
import type { NotebookCell } from '../domain/notebook';
import { ANSWERS, judge, startCode, type Report } from '../domain/python-challenge';
import { LEVELS } from '../domain/sql';
import type { StopReason } from '../python/lab';
import { uid, useStore } from '../store';
import type { Outcome } from '../store/progress';
import { PageHead, RichText } from '../ui/bits';
import { play } from '../ui/sound';
import { Help, situation, Solution, Verdict } from './ChallengeParts';
import { Bench, STOPPED } from './Notebook';

/** Células de cada desafio, enquanto o programa estiver aberto. */
const drafts = new Map<string, NotebookCell[]>();

export function PythonChallengePage({ id }: { id: string }) {
  const { data, go, finish } = useStore();
  const { base, challenge: c, next } = findPythonChallenge(id)!;
  const [cells, setCells] = useState<NotebookCell[]>(() => drafts.get(id) ?? startCode(c).map((text) => ({ id: uid(), kind: 'code', text })));
  const latest = useRef(cells);
  const write = (fn: (list: NotebookCell[]) => NotebookCell[]) => { latest.current = fn(latest.current); drafts.set(id, latest.current); setCells(latest.current); };
  const [verdict, setVerdict] = useState<{ text: string; original?: string; outcome?: Outcome } | null>(null);
  const state = data.solved[id];
  const level = LEVELS[c.level - 1]!;

  const done = (r: Report | StopReason) => {
    if (typeof r === 'string') return setVerdict({ text: `${STOPPED[r]} O que você escreveu continua aqui, mas as variáveis se perderam.` });
    const wrong = judge(c, r, base.tables.map((t) => `${t.name}.csv`));
    if (data.settings.sound) play(wrong ? 'wrong' : 'right');
    if (wrong) setVerdict({ text: wrong.text, original: wrong.error && `${wrong.error.type}${wrong.error.message && `: ${wrong.error.message}`}` });
    else setVerdict({ text: c.why, outcome: finish({ kind: 'solve', id, xp: level.xp }) });
  };
  return (
    <main className="page wide">
      <button className="back" onClick={() => go({ page: 'desafios-python', id: base.id })}><ArrowLeft size={18} aria-hidden /> Desafios de {base.title}</button>
      <PageHead title={c.title} sub={situation(level, state)} />
      <Bench base={base} cells={cells} read={() => latest.current} write={write}
        intro={(
          <section className="panel ask">
            <RichText text={c.ask} />
            <p className="muted">Guarde {ANSWERS[c.answer]} em uma variável chamada <code>resposta</code>.{c.columns && <> Colunas, nesta ordem: {c.columns.map((x, i) => <span key={x}>{i > 0 && ', '}<code>{x}</code></span>)}. Os nomes podem ser outros.</>} O que você escrever fica aqui até fechar o Dada.</p>
          </section>
        )}
        verdict={verdict && <Verdict {...verdict} seen={state?.seen} next={Boolean(next)} onNext={() => go(next ? { page: 'desafio-python', id: next.id } : { page: 'desafios-python', id: base.id })} />}
        side={<Help id={id} hints={c.hints}><Solution code={c.solution} why={c.why} /></Help>}
        check={{ challenge: c, onStart: () => setVerdict(null), onDone: done }} />
    </main>
  );
}
