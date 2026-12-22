import { Search } from 'lucide-react';
import { useState } from 'react';
import { concepts, findTrail } from '../content';
import { useStore } from '../store';
import { isUnlocked } from '../store/progress';
import { PageHead } from '../ui/bits';
import { Icon } from '../ui/Icon';

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function LibraryPage({ search }: { search?: boolean }) {
  const { data, go } = useStore();
  const [q, setQ] = useState('');
  const words = fold(q).split(/\s+/).filter(Boolean);
  const found = concepts.filter((c) => {
    const text = fold(`${c.step.concept!.term} ${c.step.concept!.definition} ${c.lesson.title} ${c.trail.title}`);
    return words.every((w) => text.includes(w));
  });
  return (
    <main className="page">
      <PageHead title="Biblioteca" sub={`${concepts.length} conceitos para consultar quando a dúvida aparecer.`} />
      <label className="search"><Search aria-hidden /><input type="search" autoFocus={search} aria-label="Buscar conceito" placeholder="Buscar, por exemplo: idempotência" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      {found.length === 0 && <div className="empty"><p>Nada encontrado para "{q}". Tente outra palavra.</p></div>}
      <div className="glossary">
        {found.map(({ trail, lesson, step, stepIndex }) => {
          const free = isUnlocked(data, findTrail(trail.id)!, trail.lessons.indexOf(lesson));
          return (
            <article key={`${lesson.id}${stepIndex}`} style={{ '--c': trail.color } as React.CSSProperties}>
              <span className="origin"><Icon name={trail.icon} size={16} /> {trail.title}</span>
              <h2>{step.concept!.term}</h2><p>{step.concept!.definition}</p>
              {free ? <button className="linkish" onClick={() => go({ page: 'explicacao', id: lesson.id, step: stepIndex })}>Abrir a explicação</button> : <small className="muted">Explicação em "{lesson.title}", ainda bloqueada</small>}
            </article>
          );
        })}
      </div>
    </main>
  );
}
