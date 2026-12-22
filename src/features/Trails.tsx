import { ArrowLeft, Check, Lock, Network, Play, Swords } from 'lucide-react';
import { findTrail, trails } from '../content';
import { AREAS, type Trail } from '../domain/content';
import { currentEnergy } from '../domain/gamification';
import { mapFromTrail } from '../domain/mindmap';
import { uid, useStore } from '../store';
import { doneIn, isUnlocked, trailDone } from '../store/progress';
import { Meter, PageHead } from '../ui/bits';
import { Icon } from '../ui/Icon';

export function TrailCard({ trail }: { trail: Trail }) {
  const data = useStore((s) => s.data);
  const done = doneIn(data, trail);
  return (
    <button className="trail-card" style={{ '--c': trail.color } as React.CSSProperties} onClick={() => useStore.getState().go({ page: 'trilha', id: trail.id })}>
      <span className="tile"><Icon name={trail.icon} size={28} /></span>
      <span className="trail-text"><b>{trail.title}</b><small>{trail.description}</small></span>
      <span className="trail-foot"><Meter value={done} max={trail.lessons.length} label={`${done} de ${trail.lessons.length} lições`} color={trail.color} /><small>{done}/{trail.lessons.length}</small></span>
    </button>
  );
}

export function TrailsPage() {
  return (
    <main className="page">
      <PageHead title="Minhas trilhas" sub="Comece por qualquer uma. Dentro de cada trilha, uma lição abre a próxima." />
      {AREAS.map((area) => {
        const list = trails.filter((t) => t.area === area);
        return list.length > 0 && <section key={area}><h2>{area}</h2><div className="cards-grid">{list.map((t) => <TrailCard key={t.id} trail={t} />)}</div></section>;
      })}
    </main>
  );
}

export function TrailPage({ id }: { id: string }) {
  const { data, go, saveMap, notify } = useStore();
  const trail = findTrail(id)!;
  const complete = trailDone(data, trail);
  const energy = data.settings.energy ? currentEnergy(data.energy, new Date()).value : 1;
  const open = (lessonId: string) => {
    if (!(lessonId in data.lessons) && energy === 0) {
      notify('Você está sem energia para uma lição nova. Uma revisão recupera um ponto.', { label: 'Revisar', run: () => go({ page: 'revisar' }) });
      return;
    }
    go({ page: 'licao', id: lessonId });
  };
  const makeMap = () => {
    const map = mapFromTrail(trail, uid(), new Date());
    saveMap(map);
    go({ page: 'mapa', id: map.id });
  };
  return (
    <main className="page" style={{ '--c': trail.color } as React.CSSProperties}>
      <button className="back" onClick={() => go({ page: 'trilhas' })}><ArrowLeft size={18} aria-hidden /> Minhas trilhas</button>
      <div className="trail-hero">
        <span className="tile big"><Icon name={trail.icon} size={40} /></span>
        <div><h1>{trail.title}</h1><p>{trail.description}</p></div>
        <button className="btn ghost" onClick={makeMap}><Network size={18} aria-hidden /> Gerar mapa mental</button>
      </div>
      <ol className="pipeline">
        {trail.lessons.map((l, i) => {
          const done = l.id in data.lessons;
          const free = isUnlocked(data, trail, i);
          return (
            <li key={l.id} className={done ? 'done' : free ? 'free' : 'locked'}>
              <button className="node" disabled={!free} aria-label={`${l.title}${done ? ', concluída' : free ? '' : ', bloqueada'}`} onClick={() => open(l.id)}>{done ? <Check size={30} /> : free ? <Play size={28} /> : <Lock size={24} />}</button>
              <div className="node-text">
                <b>{l.title}</b><p>{l.summary}</p>
                {done && <small>Melhor resultado: {Math.round(data.lessons[l.id]!.best * 100)}%</small>}
                {!free && <small>Conclua a lição anterior para abrir</small>}
              </div>
            </li>
          );
        })}
        <li className={id in data.challenges ? 'done' : complete ? 'free' : 'locked'}>
          <button className="node" disabled={!complete} aria-label="Desafio da trilha" onClick={() => go({ page: 'desafio', id })}><Swords size={28} /></button>
          <div className="node-text"><b>Desafio da trilha</b><p>Exercícios de todas as lições, misturados.</p>
            {id in data.challenges ? <small>Melhor resultado: {Math.round(data.challenges[id]! * 100)}%</small> : !complete && <small>Abre quando todas as lições estiverem concluídas</small>}</div>
        </li>
      </ol>
      <p className="muted small">Conteúdo revisado em {trail.reviewedAt.split('-').reverse().join('/')}.</p>
    </main>
  );
}
