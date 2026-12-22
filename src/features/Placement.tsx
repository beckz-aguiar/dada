import { Check, Flag } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { findTrail, placementOf } from '../content';
import { LEVEL_NAMES, type PlacementQuestion, type Trail } from '../domain/content';
import { shuffle } from '../domain/exercise';
import { levelsOf, nextStep } from '../domain/placement';
import { useStore } from '../store';
import { CodeBlock, Confirm } from '../ui/bits';
import { SessionFrame } from './Session';
import { useStudyTime } from './useStudyTime';

const UNSURE = 'Não sei';

/** Um botão por nível, com a primeira lição de cada um. */
export function LevelPicker({ trail, onPick }: { trail: Trail; onPick: (lesson: string) => void }) {
  return (
    <div className="levels" role="group" aria-label="Escolher um nível">
      {levelsOf(trail).map(({ level, lessons }) => (
        <button key={level} className="option" onClick={() => onPick(lessons[0]!.id)}><span><b>{LEVEL_NAMES[level]}</b><small>{lessons.map((l) => l.title).join(', ')}</small></span></button>
      ))}
    </div>
  );
}

function Question({ question, number, max, onAnswer }: { question: PlacementQuestion; number: number; max: number; onAnswer: (picked: string) => void }) {
  const options = useMemo(() => [...shuffle([question.correct, ...question.wrong]), UNSURE], [question]);
  const [picked, setPicked] = useState<string | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const o = options[Number(e.key) - 1];
      if (o) setPicked(o);
      // Com foco num botão, Enter já aciona o próprio botão.
      if (e.key === 'Enter' && picked !== null && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); onAnswer(picked); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  return (
    <>
      <main className="session-body">
        <div className="exercise">
          <p className="eyebrow">Pergunta {number}, de no máximo {max}</p>
          <h1 ref={title} tabIndex={-1}>{question.q}</h1>
          {question.code && <CodeBlock code={question.code} />}
          <div className="options" role="group" aria-label="Opções">
            {options.map((o, i) => <button key={o} className="option" aria-pressed={picked === o} onClick={() => setPicked(o)}><kbd>{i + 1}</kbd><span>{o}</span></button>)}
          </div>
        </div>
      </main>
      <footer><p className="muted">Não vale nota. Na dúvida, escolha "{UNSURE}".</p><button className="btn" disabled={picked === null} onClick={() => onAnswer(picked!)}>Continuar</button></footer>
    </>
  );
}

export function PlacementPage({ id }: { id: string }) {
  const { go, place } = useStore.getState();
  const trail = findTrail(id)!;
  const questions = placementOf(id);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [leaving, setLeaving] = useState(false);
  const answered = questions.filter((q) => q.id in picked);
  const step = nextStep(trail, questions, Object.fromEntries(answered.map((q) => [q.id, picked[q.id] === q.correct])));
  useStudyTime(id, step.kind === 'ask');
  const back = () => go({ page: 'trilha', id });

  if (step.kind === 'ask') {
    return (
      <SessionFrame value={answered.length} max={questions.length} onExit={() => (answered.length ? setLeaving(true) : back())}>
        <Question key={step.question.id} question={step.question} number={answered.length + 1} max={questions.length} onAnswer={(o) => setPicked({ ...picked, [step.question.id]: o })} />
        {leaving && <Confirm title="Sair da triagem?" text="As respostas não serão guardadas. Você pode refazer quando quiser." action="Sair" onYes={back} onNo={() => setLeaving(false)} />}
      </SessionFrame>
    );
  }
  const { start, firm, cause } = step;
  const choose = (lesson: string, from: 'triagem' | 'escolha') => { place(id, lesson, from); go({ page: 'trilha', id, start: true }); };
  const first = start === trail.lessons[0];
  return (
    <main className="placement-result">
      <p className="eyebrow">{trail.title}</p>
      <h1>{first ? 'Vale começar do início' : `Sugestão: começar em "${start.title}"`}</h1>
      <p>{cause
        ? <>É do nível <b>{LEVEL_NAMES[start.level!]}</b> e é a primeira lição em que apareceu dúvida.{!first && ' O que vem antes fica aberto e marcado como dispensado.'}</>
        : <>Você acertou tudo. O nível <b>{LEVEL_NAMES[start.level!]}</b> não tem perguntas na triagem, então é por ele que vale começar.</>}</p>
      {firm.length > 0 && <section><h2>O que já está firme</h2><ul className="firm">{firm.map((l) => <li key={l.id}><Check size={18} aria-hidden /> {l.title}</li>)}</ul></section>}
      <div className="row wrap"><button className="btn" autoFocus onClick={() => choose(start.id, 'triagem')}><Flag size={18} aria-hidden /> Começar por aqui</button></div>
      <section><h2>Prefere outro ponto?</h2><LevelPicker trail={trail} onPick={(l) => choose(l, 'escolha')} /></section>
      <details><summary>Ver as respostas</summary>
        <ol className="answers">{answered.map((q) => {
          const ok = picked[q.id] === q.correct;
          return <li key={q.id}><b>{q.q}</b>{q.code && <CodeBlock code={q.code} />}<p>{ok ? 'Você acertou: ' : <>Sua resposta: {picked[q.id]}. Resposta certa: </>}<strong>{q.correct}</strong></p><p className="muted">{q.why}</p></li>;
        })}</ol>
      </details>
    </main>
  );
}
