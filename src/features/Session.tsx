import { Check, X, Zap } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { findExercise } from '../content';
import type { Exercise, Lesson } from '../domain/content';
import { solutionText, isCorrect, type Answer } from '../domain/exercise';
import { ACHIEVEMENTS, currentEnergy, PRACTICE_XP_DAY } from '../domain/gamification';
import { accuracy, answerCurrent, isFinished, startSession } from '../domain/session';
import { useStore } from '../store';
import type { Finish, Outcome } from '../store/progress';
import { CodeBlock, Confirm, Meter } from '../ui/bits';
import { Icon } from '../ui/Icon';
import { Mark } from '../ui/Brand';
import { play } from '../ui/sound';
import { ExerciseInput } from './ExerciseInput';
import { useStudyTime } from './useStudyTime';

export function SessionFrame({ value, max, onExit, children, extra }: { value: number; max: number; onExit: () => void; children: ReactNode; extra?: ReactNode }) {
  return (
    <div className="session">
      <header>
        <button className="icon-btn" aria-label="Sair" onClick={onExit}><X /></button>
        <Meter value={value} max={max} label="Progresso" />
        {extra}
      </header>
      {children}
    </div>
  );
}

export function Result({ outcome, title, lines, onDone, children }: { outcome: Outcome; title: string; lines: { label: string; value: string }[]; onDone: () => void; children?: ReactNode }) {
  const sound = useStore((s) => s.data.settings.sound);
  useEffect(() => { if (sound) play('done'); }, [sound]);
  const earned = ACHIEVEMENTS.filter((a) => outcome.achievements.includes(a.id));
  return (
    <main className="result-page">
      <Mark mood="festa" size={128} />
      <h1>{title}</h1>
      <dl className="stats big">
        {outcome.xp > 0 && <div><dt>XP ganho</dt><dd>+{outcome.xp}</dd></div>}
        {lines.map((l) => <div key={l.label}><dt>{l.label}</dt><dd>{l.value}</dd></div>)}
        <div><dt>Sequência</dt><dd>{outcome.streak} {outcome.streak === 1 ? 'dia' : 'dias'}</dd></div>
      </dl>
      {earned.map((a) => <p key={a.id} className="earned"><Icon name={a.icon} /> <span><strong>Conquista: {a.title}.</strong> {a.detail}</span></p>)}
      {outcome.capped && <p className="muted">Você chegou aos {PRACTICE_XP_DAY} XP de treino de hoje. O treino continua livre e conta como dia ativo.</p>}
      <div className="row center">{children}<button className="btn" autoFocus onClick={onDone}>Continuar</button></div>
    </main>
  );
}

/** Roda uma lista de exercícios até todos serem acertados. */
export function Session({ keys, find = findExercise, study, title, spendsEnergy, toFinish, onExit, renderNext }: {
  keys: string[]; find?: (key: string) => { exercise: Exercise; lesson: Lesson } | undefined; /** Origem do tempo de estudo. */ study: string; title: string; spendsEnergy: boolean; toFinish: (first: Record<string, boolean>) => Finish; onExit: () => void; renderNext?: ReactNode;
}) {
  const store = useStore();
  const [s, setS] = useState(() => startSession(keys));
  const [turn, setTurn] = useState(0);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [checked, setChecked] = useState<boolean | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  useStudyTime(study, outcome === null);
  const button = useRef<HTMLButtonElement>(null);
  const body = useRef<HTMLElement>(null);
  const current = s.queue[0] === undefined ? undefined : find(s.queue[0]);

  const act = () => {
    if (!current) return;
    if (checked === null) {
      if (answer === null) return;
      const ok = isCorrect(current.exercise, answer);
      setChecked(ok);
      if (store.data.settings.sound) play(ok ? 'right' : 'wrong');
      if (!ok && spendsEnergy) store.loseEnergy();
      return;
    }
    const next = answerCurrent(s, checked);
    setS(next);
    setChecked(null);
    setAnswer(null);
    setTurn((t) => t + 1);
    body.current?.scrollTo(0, 0);
    if (isFinished(next)) setOutcome(store.finish(toFinish(next.first)));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Com foco num botão, Enter já aciona o próprio botão.
      if (e.key !== 'Enter' || leaving || outcome || e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      act();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  useEffect(() => { if (checked !== null) button.current?.focus(); }, [checked]);

  if (outcome) {
    return <Result outcome={outcome} title={accuracy(s) === 1 ? 'Sem nenhum erro!' : title} lines={[{ label: 'Certas de primeira', value: `${Math.round(accuracy(s) * 100)}%` }]} onDone={onExit}>{renderNext}</Result>;
  }
  if (!current) return null;
  const { exercise: ex, lesson } = current;
  const again = s.queue[0]! in s.first;
  return (
    <SessionFrame
      value={s.total - s.queue.length + (checked ? 1 : 0)}
      max={s.total}
      onExit={() => (turn === 0 && checked === null ? onExit() : setLeaving(true))}
      extra={spendsEnergy && store.data.settings.energy && <span className="stat energy" title="Energia"><Zap size={20} aria-hidden /> <b>{currentEnergy(store.data.energy, new Date()).value}</b></span>}
    >
      <main ref={body} className="session-body">
        <div className="exercise" key={turn}>
          <p className="eyebrow">{again ? 'Mais uma tentativa' : lesson.title}</p>
          <h1>{ex.q}</h1>
          {ex.code && <CodeBlock code={ex.code} />}
          <ExerciseInput ex={ex} locked={checked !== null} onAnswer={setAnswer} />
        </div>
      </main>
      <footer className={checked === null ? '' : checked ? 'ok' : 'bad'}>
        <div className="feedback" aria-live="polite">
          {checked !== null && (
            <>
              <span className="badge">{checked ? <Check aria-hidden /> : <X aria-hidden />}</span>
              <div>
                <strong>{checked ? 'Certo!' : 'Ainda não.'}</strong>
                {!checked && <p><b>Resposta:</b> {solutionText(ex)}</p>}
                <p>{ex.why}</p>
              </div>
            </>
          )}
        </div>
        <button ref={button} className={`btn ${checked === null ? '' : checked ? 'good' : 'danger'}`} disabled={checked === null && answer === null} onClick={act}>
          {checked === null ? 'Verificar' : 'Continuar'}
        </button>
      </footer>
      {leaving && <Confirm title="Sair da sessão?" text="As respostas desta sessão não serão contadas." action="Sair" onYes={onExit} onNo={() => setLeaving(false)} />}
    </SessionFrame>
  );
}
