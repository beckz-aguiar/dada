import { ArrowLeft, Check, ChevronsRight, Compass, Flag, Lock, Network, Play, Star, Swords } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { findTrail, placementOf, trails } from '../content';
import { AREAS, LEVEL_NAMES, type Lesson, type Level, type Trail } from '../domain/content';
import { currentEnergy } from '../domain/gamification';
import { mapFromTrail } from '../domain/mindmap';
import { levelsOf } from '../domain/placement';
import { uid, useStore } from '../store';
import type { Data } from '../store/schema';
import { countIn, dismissed, doneIn, isUnlocked, ongoing, pending, trailDone } from '../store/progress';
import { Meter, PageHead, Segmented } from '../ui/bits';
import { Icon } from '../ui/Icon';
import { LevelPicker } from './Placement';
import { PracticeButton } from './Practice';

function FavoriteButton({ trail }: { trail: Trail }) {
  const on = useStore((s) => s.data.favorites.includes(trail.id));
  const label = on ? `Tirar ${trail.title} das favoritas` : `Marcar ${trail.title} como favorita`;
  return <button className="icon-btn favorite" aria-pressed={on} aria-label={label} title={label} onClick={() => useStore.getState().toggleFavorite(trail.id)}><Star size={21} fill={on ? 'currentColor' : 'none'} aria-hidden /></button>;
}

/** O que a contagem de lições não mostra: dispensadas e, em trilha já concluída, o que chegou depois. */
function extras(data: Data, trail: Trail): string {
  const out = Object.keys(dismissed(data, trail)).length;
  const left = trail.id in data.completed ? pending(data, trail).length : 0;
  const many = (n: number, one: string, more: string) => (n > 0 ? [`${n} ${n === 1 ? one : more}`] : []);
  return [
    ...many(out, 'dispensada', 'dispensadas'),
    ...(trail.id in data.placements ? many(left, 'lição por fazer', 'lições por fazer') : many(left, 'lição nova', 'lições novas')),
  ].join(', ');
}

export function TrailCard({ trail }: { trail: Trail }) {
  const data = useStore((s) => s.data);
  const done = doneIn(data, trail);
  const total = countIn(data, trail);
  const extra = extras(data, trail);
  return (
    <div className="trail-slot"><button className="trail-card" style={{ '--c': trail.color } as React.CSSProperties} onClick={() => useStore.getState().go({ page: 'trilha', id: trail.id })}>
      <span className="tile"><Icon name={trail.icon} size={28} /></span>
      <span className="trail-text"><b>{trail.title}</b><small>{trail.description}</small></span>
      <span className="trail-foot"><Meter value={done} max={total} label={`${done} de ${total} lições`} color="var(--ct)" /><small>{done}/{total}</small>{extra && <small className="extra">{extra}</small>}</span>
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

/** Por onde começar: triagem, início ou um nível. */
function StartPanel({ trail, fresh, onClose }: { trail: Trail; fresh: boolean; onClose: () => void }) {
  const { go, place } = useStore.getState();
  const [choosing, setChoosing] = useState(false);
  const put = (lesson: string, from: 'inicio' | 'escolha') => { place(trail.id, lesson, from); onClose(); go({ page: 'trilha', id: trail.id, start: true }); };
  const most = placementOf(trail.id).length;
  return (
    <section className="panel start-panel" aria-label="Ponto de partida">
      <div><h2>{fresh ? 'Por onde começar?' : 'Mudar o ponto de partida'}</h2>
        <p className="muted">{fresh ? `Responda a no máximo ${most} perguntas rápidas e receba uma sugestão, ou decida por conta própria. Dá para mudar depois.` : 'O que você já concluiu ou abriu continua como está.'}</p></div>
      <div className="row wrap">
        <button className="btn" onClick={() => go({ page: 'triagem', id: trail.id })}><Compass size={18} aria-hidden /> {fresh ? 'Descobrir meu nível' : 'Fazer a triagem'}</button>
        <button className="btn ghost" onClick={() => put(trail.lessons[0]!.id, 'inicio')}>{fresh ? 'Nunca vi isso' : 'Voltar ao início'}</button>
        <button className="btn ghost" aria-expanded={choosing} onClick={() => setChoosing(!choosing)}>Escolher um nível</button>
      </div>
      {choosing && <LevelPicker trail={trail} onPick={(l) => put(l, 'escolha')} />}
    </section>
  );
}

/** Abre a lição, ou explica por que uma nova precisa esperar. */
export function openLesson(id: string) {
  const { data, go, notify } = useStore.getState();
  if (!(id in data.lessons) && data.settings.energy && currentEnergy(data.energy, new Date()).value === 0) {
    notify('Você está sem energia para uma lição nova. Uma revisão recupera um ponto.', { label: 'Revisar', run: () => go({ page: 'revisar' }) });
    return;
  }
  go({ page: 'licao', id });
}

export function TrailPage({ id, start }: { id: string; start?: boolean }) {
  const { data, go, saveMap } = useStore();
  const trail = findTrail(id)!;
  const levels = levelsOf(trail);
  const placeable = levels.length > 1 && placementOf(id).length > 0;
  const placement = data.placements[id];
  const fresh = placeable && !placement && doneIn(data, trail) === 0;
  const [changing, setChanging] = useState(false);
  const out = dismissed(data, trail);
  const startNode = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (start) startNode.current?.focus(); }, [start, placement?.at]);
  const complete = trailDone(data, trail);
  const makeMap = (level?: Level) => {
    const map = mapFromTrail(trail, uid(), new Date(), level);
    saveMap(map);
    go({ page: 'mapa', id: map.id });
  };
  const node = (l: Lesson) => {
    const done = l.id in data.lessons;
    const free = isUnlocked(data, trail, trail.lessons.indexOf(l));
    const skip = l.id in out;
    const here = placement?.lesson === l.id;
    return (
      <li key={l.id} className={done ? 'done' : skip ? 'free skip' : free ? 'free' : 'locked'}>
        <button ref={here ? startNode : undefined} className="node" disabled={!free} aria-label={`${l.title}${done ? ', concluída' : skip ? ', dispensada' : free ? '' : ', bloqueada'}`} onClick={() => openLesson(l.id)}>{done ? <Check size={30} /> : skip ? <ChevronsRight size={28} /> : free ? <Play size={28} /> : <Lock size={24} />}</button>
        <div className="node-text">
          <b>{l.title}</b><p>{l.summary}</p>
          {here && !done && <small className="here"><Flag size={14} aria-hidden /> Seu ponto de partida</small>}
          {done && <small>Melhor resultado: {Math.round(data.lessons[l.id]!.best * 100)}%</small>}
          {skip && <small>Dispensada. Abra se quiser rever.</small>}
          {!free && <small>Conclua a lição anterior para abrir</small>}
        </div>
      </li>
    );
  };
  const challenge = (
    <li className={id in data.challenges ? 'done' : complete ? 'free' : 'locked'}>
      <button className="node" disabled={!complete} aria-label="Desafio da trilha" onClick={() => go({ page: 'desafio', id })}><Swords size={28} /></button>
      <div className="node-text"><b>Desafio da trilha</b><p>Exercícios de todas as lições, misturados.</p>
        {id in data.challenges ? <small>Melhor resultado: {Math.round(data.challenges[id]! * 100)}%</small> : !complete && <small>Abre quando todas as lições estiverem concluídas{placeable && ' ou dispensadas'}</small>}</div>
    </li>
  );
  const extra = extras(data, trail);
  return (
    <main className="page" style={{ '--c': trail.color } as React.CSSProperties}>
      <button className="back" onClick={() => go({ page: 'trilhas' })}><ArrowLeft size={18} aria-hidden /> Minhas trilhas</button>
      <div className="trail-hero">
        <span className="tile big"><Icon name={trail.icon} size={40} /></span>
        <div><h1>{trail.title}</h1><p>{trail.description}</p>{extra && <p className="small">{doneIn(data, trail)} de {countIn(data, trail)} lições concluídas, {extra}.</p>}</div>
        <div className="row wrap end"><FavoriteButton trail={trail} /><PracticeButton trail={trail} />{levels.length === 0 && <button className="btn ghost" onClick={() => makeMap()}><Network size={18} aria-hidden /> Gerar mapa mental</button>}{placeable && !fresh && <button className="btn ghost" aria-expanded={changing} onClick={() => setChanging(!changing)}><Compass size={18} aria-hidden /> Mudar ponto de partida</button>}</div>
      </div>
      {(fresh || changing) && <StartPanel trail={trail} fresh={fresh} onClose={() => setChanging(false)} />}
      {levels.length === 0 ? <ol className="pipeline">{trail.lessons.map(node)}{challenge}</ol> : <>
        {levels.map(({ level, lessons }) => (
          <section key={level} className="level">
            <h2>{LEVEL_NAMES[level]} <small>{lessons.filter((l) => l.id in data.lessons).length} de {lessons.length}</small><button className="linkish" aria-label={`Gerar mapa mental do nível ${LEVEL_NAMES[level]}`} onClick={() => makeMap(level)}><Network size={16} aria-hidden /> Gerar mapa</button></h2>
            <ol className="pipeline">{lessons.map(node)}</ol>
          </section>
        ))}
        <section className="level"><h2>Para fechar</h2><ol className="pipeline">{challenge}</ol></section>
      </>}
      <p className="muted small">Conteúdo revisado em {trail.reviewedAt.split('-').reverse().join('/')}.</p>
    </main>
  );
}
