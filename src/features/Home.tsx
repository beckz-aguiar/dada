import { Layers, Play, RotateCcw } from 'lucide-react';
import { findExercise, findLesson, trails } from '../content';
import { currentStreak, dayKey, lastDays, levelOf } from '../domain/gamification';
import { isDue } from '../domain/srs';
import { useStore } from '../store';
import { isUnlocked, trailDone } from '../store/progress';
import type { Data } from '../store/schema';
import { Icon } from '../ui/Icon';
import { Mark } from '../ui/Brand';
import { TrailCard } from './Trails';

export const dueKeys = (d: Data, now: Date) =>
  Object.keys(d.memory).filter((k) => findExercise(k) && isDue(d.memory[k]!, now)).sort((a, b) => d.memory[a]!.dueAt.localeCompare(d.memory[b]!.dueAt));

/** Continua a trilha mexida por último; se ela acabou, sugere a primeira incompleta. */
function nextLesson(d: Data) {
  const recent = Object.entries(d.lessons).sort((a, b) => b[1].at.localeCompare(a[1].at)).map(([id]) => findLesson(id)?.trail).find((t) => t && !trailDone(d, t));
  const trail = recent ?? trails.find((t) => !trailDone(d, t));
  if (!trail) return null;
  const index = trail.lessons.findIndex((l, i) => !(l.id in d.lessons) && isUnlocked(d, trail, i));
  return { trail, lesson: trail.lessons[index]!, index };
}

export function HomePage() {
  const { data, go } = useStore();
  const now = new Date();
  const today = data.activity[dayKey(now)] ?? 0;
  const goal = data.settings.dailyGoal;
  const next = nextLesson(data);
  const due = dueKeys(data, now).length;
  const cards = data.cards.filter((c) => isDue(c.memory, now)).length;
  const streak = currentStreak(data.streak, now);
  const level = levelOf(data.xp);
  const fresh = Object.keys(data.lessons).length === 0;
  const met = today >= goal;
  const ring = 2 * Math.PI * 44;
  return (
    <main className="page">
      <section className="hero">
        <Mark mood={met ? 'festa' : 'calmo'} size={120} />
        <div className="hero-text">
          <h1>{fresh ? 'Boas-vindas ao Dada!' : `Olá${data.name ? `, ${data.name}` : ''}!`}</h1>
          <p>{fresh ? 'Vamos manter seus conceitos de dados em dia. Cada lição explica primeiro e pergunta depois.' : met ? 'Meta de hoje cumprida. O que vier agora é bônus.' : `Faltam ${goal - today} XP para a meta de hoje.`}</p>
          {next && <button className="btn light" onClick={() => go({ page: 'trilha', id: next.trail.id })}><Play size={19} aria-hidden /> {fresh ? 'Escolher a primeira lição' : `Continuar ${next.trail.title}: ${next.lesson.title}`}</button>}
        </div>
        <div className="ring" role="img" aria-label={`${today} de ${goal} XP hoje`}>
          <svg viewBox="0 0 104 104"><circle cx="52" cy="52" r="44" /><circle className="fill" cx="52" cy="52" r="44" strokeDasharray={ring} strokeDashoffset={ring * (1 - Math.min(1, today / goal))} /></svg>
          <span><b>{today}</b><small>de {goal} XP</small></span>
        </div>
      </section>

      <div className="split">
        <section className="panel">
          <h2>Para revisar</h2>
          <button className="todo" disabled={fresh} onClick={() => go({ page: 'revisar' })}><RotateCcw aria-hidden /><span><b>{due === 0 ? 'Nenhum exercício vencido' : due === 1 ? '1 exercício no ponto' : `${due} exercícios no ponto`}</b><small>Voltam perto da hora em que seriam esquecidos</small></span></button>
          <button className="todo" onClick={() => go(cards ? { page: 'estudar', id: null } : { page: 'cartoes' })}><Layers aria-hidden /><span><b>{cards === 0 ? 'Nenhum cartão vencido' : cards === 1 ? '1 cartão para hoje' : `${cards} cartões para hoje`}</b><small>Seus baralhos personalizados</small></span></button>
        </section>
        <section className="panel">
          <h2>{streak > 0 ? `${streak} ${streak === 1 ? 'dia' : 'dias'} de sequência` : 'Sua semana'}</h2>
          <ul className="week">
            {lastDays(now, 7).map((d) => {
              const on = (data.activity[d] ?? 0) > 0 || data.streak.lastDay === d;
              const name = new Date(`${d}T12:00`).toLocaleDateString('pt-BR', { weekday: 'long' });
              return <li key={d} className={on ? 'on' : ''}><span>{on && <Icon name="Flame" size={18} />}</span><small aria-hidden>{name.slice(0, 3)}</small><span className="sr">{name}: {data.activity[d] ?? 0} XP</span></li>;
            })}
          </ul>
          <p className="muted">Nível {level.level}. Faltam {level.to - data.xp} XP para o próximo.{data.streak.freezes > 0 && ` Você tem ${data.streak.freezes} ${data.streak.freezes === 1 ? 'protetor' : 'protetores'} de sequência.`}</p>
        </section>
      </div>

      <section><h2>Trilhas</h2><div className="cards-grid">{trails.map((t) => <TrailCard key={t.id} trail={t} />)}</div></section>
    </main>
  );
}
