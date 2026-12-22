import { ArrowLeft, Check, Lock, Network, Play, Star, Swords } from 'lucide-react';
import { useState } from 'react';
import { findTrail, trails } from '../content';
import { AREAS, type Trail } from '../domain/content';
import { currentEnergy } from '../domain/gamification';
import { mapFromTrail } from '../domain/mindmap';
import { uid, useStore } from '../store';
import { doneIn, isUnlocked, ongoing, trailDone } from '../store/progress';
import { Meter, PageHead, Segmented } from '../ui/bits';
import { Icon } from '../ui/Icon';
import { PracticeButton } from './Practice';

function FavoriteButton({ trail }: { trail: Trail }) {
  const on = useStore((s) => s.data.favorites.includes(trail.id));
  const label = on ? `Tirar ${trail.title} das favoritas` : `Marcar ${trail.title} como favorita`;
  return <button className="icon-btn favorite" aria-pressed={on} aria-label={label} title={label} onClick={() => useStore.getState().toggleFavorite(trail.id)}><Star size={21} fill={on ? 'currentColor' : 'none'} aria-hidden /></button>;
}

export function TrailCard({ trail }: { trail: Trail }) {
  const data = useStore((s) => s.data);
  const done = doneIn(data, trail);
  return (
    <div className="trail-slot"><button className="trail-card" style={{ '--c': trail.color } as React.CSSProperties} onClick={() => useStore.getState().go({ page: 'trilha', id: trail.id })}>
      <span className="tile"><Icon name={trail.icon} size={28} /></span>
      <span className="trail-text"><b>{trail.title}</b><small>{trail.description}</small></span>
      <span className="trail-foot"><Meter value={done} max={trail.lessons.length} label={`${done} de ${trail.lessons.length} lições`} color="var(--ct)" /><small>{done}/{trail.lessons.length}</small></span>
    </button><FavoriteButton trail={trail} /></div>
  );
}

type Filter = 'todas' | 'andamento' | 'favoritas' | 'concluidas';
const EMPTY: Record<Filter, string> = {
  todas: '',
  andamento: 'Uma trilha aparece aqui depois da primeira lição concluída e sai quando todas estiverem prontas.',
  favoritas: 'Use a estrela de uma trilha para guardá-la aqui, mesmo antes de começar.',
  concluidas: 'Uma trilha aparece aqui quando todas as lições dela estiverem concluídas.',
};

export function TrailsPage() {
  const data = useStore((s) => s.data);
  const [filter, setFilter] = useState<Filter>('todas');
  const lists: Record<Filter, Trail[]> = {
    todas: trails,
    andamento: ongoing(data, trails),
    favoritas: trails.filter((t) => data.favorites.includes(t.id)),
    concluidas: trails.filter((t) => trailDone(data, t)),
  };
  const names: Record<Filter, string> = { todas: 'Todas', andamento: 'Em andamento', favoritas: 'Favoritas', concluidas: 'Concluídas' };
  return (
    <main className="page">
      <PageHead title="Minhas trilhas" sub="Comece por qualquer uma. Dentro de cada trilha, uma lição abre a próxima." />
      <Segmented label="Filtrar trilhas" value={filter} onChange={setFilter} options={(Object.keys(names) as Filter[]).map((f) => ({ value: f, label: `${names[f]} (${lists[f].length})` }))} />
      {filter !== 'todas' && (lists[filter].length === 0 ? <div className="empty"><p>{EMPTY[filter]}</p></div> : <div className="cards-grid">{lists[filter].map((t) => <TrailCard key={t.id} trail={t} />)}</div>)}
      {filter === 'todas' && AREAS.map((area) => {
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
        <div className="row wrap end"><FavoriteButton trail={trail} /><PracticeButton trail={trail} /><button className="btn ghost" onClick={makeMap}><Network size={18} aria-hidden /> Gerar mapa mental</button></div>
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
