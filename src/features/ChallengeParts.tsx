import { Check, Lightbulb, SkipForward, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { SimItem } from '../domain/simulation-data';
import { useStore } from '../store';
import { seeSolution, type Outcome } from '../store/progress';
import { CodeBlock, Confirm, RichText } from '../ui/bits';

/** Resultado da correção. Com `outcome`, está certo. */
export function Verdict({ text, original, outcome, seen, next, onNext }: { text: string; original?: string; outcome?: Outcome; seen?: boolean; next: boolean; onNext: () => void }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { ref.current?.scrollIntoView({ block: 'nearest' }); }, []);
  return (
    <section ref={ref} className={`verdict ${outcome ? 'ok' : 'bad'}`} role="status">
      <span className="badge">{outcome ? <Check aria-hidden /> : <X aria-hidden />}</span>
      <div>
        <strong>{outcome ? `Certo!${outcome.xp > 0 ? ` +${outcome.xp} XP` : ''}` : 'Ainda não.'}</strong>
        <RichText text={text} />
        {original && <p className="original">Mensagem original: <code>{original}</code></p>}
        {outcome && outcome.xp === 0 && <p>{seen ? 'Como a solução foi vista antes, este desafio não dá XP. O dia conta como ativo.' : 'Você já tinha resolvido este desafio. O dia conta como ativo.'}</p>}
        {outcome && outcome.achievements.length > 0 && <p>Nova conquista! Veja no seu perfil.</p>}
      </div>
      {outcome && <button className="btn good" onClick={onNext}>{next ? 'Próximo desafio' : 'Ver desafios'}</button>}
    </section>
  );
}

export function Hints({ hints }: { hints: string[] }) {
  const [shown, setShown] = useState(0);
  return (
    <>
      <h2>Ajuda</h2>
      {shown > 0 && <ol className="hints">{hints.slice(0, shown).map((h) => <li key={h}><RichText text={h} /></li>)}</ol>}
      {shown < hints.length && <button className="btn ghost small" onClick={() => setShown(shown + 1)}><Lightbulb size={17} aria-hidden /> Ver dica {shown + 1} de {hints.length}</button>}
    </>
  );
}

/** Desafio dentro de uma simulação de entrevista. Com orientação, a correção aparece na hora. */
export interface TaskProps {
  id: string;
  guided: boolean;
  /** O que a pessoa já escreveu. */
  work: SimItem['work'];
  onWork: (work: SimItem['work']) => void;
  onDone: (solved: boolean) => void;
}

export function TaskActions({ guided, busy, solved = false, onCheck, onSkip }: { guided: boolean; busy?: boolean; solved?: boolean; onCheck?: () => void; onSkip: () => void }) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      {onCheck && !solved && <button className="btn" disabled={busy} onClick={onCheck}><Check size={18} aria-hidden /> {guided ? 'Conferir' : 'Entregar'}</button>}
      {!solved && <button className="btn ghost" disabled={busy} onClick={() => setAsking(true)}><SkipForward size={17} aria-hidden /> Seguir sem resolver</button>}
      {asking && <Confirm title="Seguir sem resolver?" text={`Você não volta a este desafio nesta simulação. ${guided ? 'A solução comentada aparece em seguida.' : 'A solução comentada aparece no final.'}`} action="Seguir" onNo={() => setAsking(false)} onYes={() => { setAsking(false); onSkip(); }} />}
    </>
  );
}

export function TaskVerdict({ ok, text, original, onNext }: { ok: boolean; text: string; original?: string; onNext: () => void }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { ref.current?.scrollIntoView({ block: 'nearest' }); }, []);
  return (
    <section ref={ref} className={`verdict ${ok ? 'ok' : 'bad'}`} role="status">
      <span className="badge">{ok ? <Check aria-hidden /> : <X aria-hidden />}</span>
      <div><strong>{ok ? 'Certo!' : 'Ainda não.'}</strong><RichText text={text} />{original && <p className="original">Mensagem original: <code>{original}</code></p>}</div>
      {ok && <button className="btn good" onClick={onNext}>Explicar a solução</button>}
    </section>
  );
}

/** Dicas, uma por vez, e a solução, com aviso antes de mostrar. */
export function Help({ id, hints, children }: { id: string; hints: string[]; children: ReactNode }) {
  const state = useStore((s) => s.data.solved[id]);
  const [asking, setAsking] = useState(false);
  const [solution, setSolution] = useState(false);
  return (
    <>
      <Hints hints={hints} />
      {!solution && <button className="btn ghost small" onClick={() => (state ? setSolution(true) : setAsking(true))}>Ver solução</button>}
      {solution && <div className="solution"><h3>Uma solução possível</h3>{children}</div>}
      {asking && <Confirm title="Ver a solução?" text="Você ainda pode fazer o desafio, mas ele não dará XP e ficará marcado como praticado." action="Mostrar" onYes={() => { useStore.getState().update((d) => seeSolution(d, id)); setAsking(false); setSolution(true); }} onNo={() => setAsking(false)} />}
    </>
  );
}

export const Solution = ({ code, why }: { code: string; why: string }) => <><CodeBlock code={code} /><RichText text={why} /></>;

/** Nível e situação de um desafio, para o subtítulo. */
export const situation = (level: { title: string; xp: number }, state: { at: string | null; seen: boolean } | undefined) =>
  `${level.title} · ${state?.at ? (state.seen ? 'praticado' : 'resolvido') : state ? 'solução vista, sem XP' : `${level.xp} XP`}`;
