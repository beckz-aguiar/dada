import { Dumbbell, RotateCcw } from 'lucide-react';
import { useMemo } from 'react';
import { findLesson, findTrail, trails, variationsOf } from '../content';
import type { Trail } from '../domain/content';
import { buildPractice } from '../domain/variation';
import { useStore } from '../store';
import { practiceWeight } from '../store/progress';
import type { Data } from '../store/schema';
import { Icon } from '../ui/Icon';
import { Session } from './Session';

const SIZE = 10;

/** Lições concluídas que têm variações. */
const ready = (d: Data, trail: Trail) => trail.lessons.filter((l) => l.id in d.lessons && variationsOf(l.id).length > 0);
export const canPractice = (d: Data, trail: Trail) => ready(d, trail).length > 0;

export function PracticePage({ id, round = 0 }: { id: string; round?: number }) {
  const { go } = useStore.getState();
  const trail = findTrail(id)!;
  // Sorteia ao entrar: responder muda os pesos, mas não a sessão em andamento.
  const items = useMemo(() => {
    const { data } = useStore.getState();
    const built = buildPractice(ready(data, trail).map((l) => ({ lessonId: l.id, weight: practiceWeight(data, l), variations: variationsOf(l.id) })), SIZE, Math.random);
    return new Map(built.map((i) => [i.key, { exercise: i.exercise, lesson: findLesson(i.lessonId)!.lesson }]));
  }, [trail]);
  return (
    <Session keys={[...items.keys()]} find={(k) => items.get(k)} study={id} title="Treino concluído" spendsEnergy={false} onExit={() => go({ page: 'trilha', id })} toFinish={(first) => ({ kind: 'practice', first })}
      renderNext={<button className="btn ghost" onClick={() => go({ page: 'treino', id, round: round + 1 })}><RotateCcw size={18} aria-hidden /> Treinar de novo</button>} />
  );
}

export function PracticeButton({ trail }: { trail: Trail }) {
  const { data, go } = useStore();
  return canPractice(data, trail) && <button className="btn" onClick={() => go({ page: 'treino', id: trail.id })}><Dumbbell size={18} aria-hidden /> Continuar treinando</button>;
}

/** Trilhas com treino liberado, para a aba Treinos. */
export function PracticeList() {
  const { data, go } = useStore();
  const open = trails.filter((t) => canPractice(data, t));
  return (
    <section><h2>Continuar treinando</h2>
      {open.length === 0 ? <p className="muted">Conclua uma lição e treine o assunto dela com exercícios que mudam a cada vez.</p> : (
        <ul className="list">{open.map((t) => {
          const count = ready(data, t).length;
          return <li key={t.id} style={{ '--c': t.color } as React.CSSProperties}><button className="list-main" onClick={() => go({ page: 'treino', id: t.id })}><Icon name={t.icon} size={26} /><span><b>{t.title}</b><small>{count === 1 ? '1 lição concluída no treino' : `${count} lições concluídas no treino`}</small></span></button></li>;
        })}</ul>
      )}
    </section>
  );
}
