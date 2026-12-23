import { ArrowLeft, ArrowRight, BookmarkPlus, Check } from 'lucide-react';
import { useMemo, useState } from 'react';
import { exerciseKey, exercises, findLesson, findTrail } from '../content';
import type { Lesson, Trail } from '../domain/content';
import { challengeShare } from '../domain/placement';
import { shuffle } from '../domain/exercise';
import { useStore, type Route } from '../store';
import { pending } from '../store/progress';
import { CodeBlock, RichText } from '../ui/bits';
import { WidgetView } from '../widgets';
import { Session, SessionFrame } from './Session';
import { useStudyTime } from './useStudyTime';

function KeepConcept({ trail, term, definition }: { trail: Trail; term: string; definition: string }) {
  const deckId = `trilha-${trail.id}`;
  const kept = useStore((s) => s.data.cards.some((c) => c.deckId === deckId && c.front === term));
  const { keepCard, notify } = useStore.getState();
  return (
    <aside className="concept">
      <div><strong>{term}</strong><p>{definition}</p></div>
      <button className="btn ghost small" disabled={kept} onClick={() => {
        if (keepCard({ id: deckId, name: trail.title, color: trail.color, icon: trail.icon }, term, definition)) notify('Conceito guardado nos seus cartões.');
      }}>{kept ? <><Check size={17} aria-hidden /> Guardado</> : <><BookmarkPlus size={17} aria-hidden /> Guardar cartão</>}</button>
    </aside>
  );
}

function Explain({ trail, lesson, start = 0, onExit, onPractice, practiceLabel }: {
  trail: Trail; lesson: Lesson; start?: number; onExit: () => void; onPractice: () => void; practiceLabel: string;
}) {
  const [at, setAt] = useState(start);
  useStudyTime(trail.id);
  const step = lesson.steps[at]!;
  const last = at === lesson.steps.length - 1;
  return (
    <SessionFrame value={at + 1} max={lesson.steps.length} onExit={onExit} extra={!last && <button className="btn ghost small" onClick={onPractice}>{practiceLabel}</button>}>
      <main className="session-body" key={at}>
        <article className="explain">
          <p className="eyebrow">{lesson.title}, passo {at + 1} de {lesson.steps.length}</p>
          <h1>{step.title}</h1>
          <RichText text={step.text} />
          {step.code && <CodeBlock code={step.code} />}
          {step.widget && <WidgetView widget={step.widget} />}
          {step.concept && <KeepConcept trail={trail} {...step.concept} />}
        </article>
      </main>
      <footer>
        <button className="btn ghost" disabled={at === 0} onClick={() => setAt(at - 1)}><ArrowLeft size={18} aria-hidden /> Voltar</button>
        {last ? <button className="btn" onClick={onPractice}>{practiceLabel}</button> : <button className="btn" onClick={() => setAt(at + 1)}>Avançar <ArrowRight size={18} aria-hidden /></button>}
      </footer>
    </SessionFrame>
  );
}

export function LessonPage({ id }: { id: string }) {
  const { go } = useStore.getState();
  const { trail, lesson, index } = findLesson(id)!;
  const [phase, setPhase] = useState<'explain' | 'practice'>('explain');
  const [wasNew] = useState(() => !(id in useStore.getState().data.lessons));
  const keys = useMemo(() => shuffle(lesson.exercises).map((e) => exerciseKey(lesson.id, e.id)), [lesson]);
  const exit = () => { const { fromPrep } = useStore.getState(); go(fromPrep ? { page: 'preparo', id: fromPrep } : { page: 'trilha', id: trail.id }); };
  if (phase === 'explain') return <Explain trail={trail} lesson={lesson} onExit={exit} onPractice={() => setPhase('practice')} practiceLabel="Ir para os exercícios" />;
  const next = trail.lessons[index + 1];
  return (
    <Session keys={keys} study={trail.id} title="Lição concluída" spendsEnergy={wasNew} onExit={exit}
      toFinish={(first) => ({ kind: 'lesson', lessonId: id, first })}
      renderNext={next && <span className="muted">A seguir: {next.title}</span>} />
  );
}

export function ExplainPage({ id, step, back = { page: 'biblioteca' } }: { id: string; step?: number; back?: Route }) {
  const { go } = useStore.getState();
  const leave = () => go(back);
  const { trail, lesson } = findLesson(id)!;
  return <Explain trail={trail} lesson={lesson} start={step} onExit={leave} onPractice={leave} practiceLabel={back.page === 'evolucao' ? 'Voltar à evolução' : 'Voltar à biblioteca'} />;
}

export function ChallengePage({ id }: { id: string }) {
  const { go } = useStore.getState();
  const trail = findTrail(id)!;
  // Só do que foi estudado ou dispensado: lição nova em trilha concluída ainda não foi explicada.
  const keys = useMemo(() => {
    const left = pending(useStore.getState().data, trail);
    const known = trail.lessons.filter((l) => !left.includes(l));
    return shuffle(known.flatMap((l) => shuffle(exercises.filter((e) => e.lesson.id === l.id)).slice(0, challengeShare(known.length)).map((e) => e.key)));
  }, [trail]);
  return <Session keys={keys} study={id} title="Desafio vencido" spendsEnergy={false} onExit={() => go({ page: 'trilha', id })} toFinish={(first) => ({ kind: 'challenge', trailId: id, first })} />;
}
