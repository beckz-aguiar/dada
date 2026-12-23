import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';
import { findTrail, trails } from '../content';
import { dateOf, daysOf, shift, summarize, timeOn, trailProgress, type PeriodKind } from '../domain/evolution';
import { currentStreak, dayKey } from '../domain/gamification';
import { timeText } from '../domain/study';
import { useStore } from '../store';
import { trailDone } from '../store/progress';
import { Meter, PageHead, Segmented } from '../ui/bits';
import { Mark } from '../ui/Brand';
import { Icon } from '../ui/Icon';

const OTHER: Record<string, string> = { revisao: 'Revisão de exercícios', cartoes: 'Cartões', mapas: 'Mapas mentais', 'treino-sql': 'Treino de SQL', 'treino-graficos': 'Treino de gráficos', 'treino-git': 'Treino de Git', 'treino-python': 'Treino de Python', entrevistas: 'Entrevistas' };
const format = (day: string, o: Intl.DateTimeFormatOptions) => dateOf(day).toLocaleDateString('pt-BR', o);
const short = (day: string) => format(day, { day: '2-digit', month: '2-digit', year: 'numeric' });
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const known = (seconds: number | null) => (seconds === null ? 'sem registro' : timeText(seconds));

function periodTitle(kind: PeriodKind, days: string[]) {
  if (kind === 'dia') return format(days[0]!, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  if (kind === 'mes') return format(days[0]!, { month: 'long', year: 'numeric' });
  return `${format(days[0]!, { day: 'numeric', month: 'short' })} a ${format(days[6]!, { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

/** Quatro tons de intensidade: até 15, 30, 60 minutos ou mais. */
const heat = (seconds: number | null) => (!seconds ? 0 : seconds < 900 ? 1 : seconds < 1800 ? 2 : seconds < 3600 ? 3 : 4);

function Calendar({ day, days, today, onPick }: { day: string; days: string[]; today: string; onPick: (day: string) => void }) {
  const data = useStore((s) => s.data);
  const [month, setMonth] = useState(day);
  const cells = daysOf('mes', month);
  const offset = (dateOf(cells[0]!).getDay() + 6) % 7;
  const entry = cells.includes(day) ? day : cells[0]!;
  const move = (e: KeyboardEvent<HTMLDivElement>) => {
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!by) return;
    e.preventDefault();
    const buttons = [...e.currentTarget.querySelectorAll('button')];
    buttons[buttons.indexOf(e.target as HTMLButtonElement) + by]?.focus();
  };
  return (
    <section className="panel calendar">
      <div className="row between">
        <h2>{format(month, { month: 'long', year: 'numeric' })}</h2>
        <div className="row tight">
          <button className="icon-btn" aria-label="Mês anterior no calendário" onClick={() => setMonth(shift('mes', month, -1, today))}><ChevronLeft /></button>
          <button className="icon-btn" aria-label="Próximo mês no calendário" disabled={cells.includes(today)} onClick={() => setMonth(shift('mes', month, 1, today))}><ChevronRight /></button>
        </div>
      </div>
      <div className="cal-grid head" aria-hidden>{['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map((n) => <small key={n}>{n}</small>)}</div>
      <div className="cal-grid" role="group" aria-label="Dias do mês" onKeyDown={move}>
        {cells.map((d, i) => {
          const seconds = timeOn(data, d);
          const active = d in data.activity;
          return (
            <button key={d} style={i === 0 ? { gridColumnStart: offset + 1 } : undefined} className={days.includes(d) ? 'in' : ''} disabled={d > today} tabIndex={d === entry ? 0 : -1}
              aria-pressed={days.length === 1 && days[0] === d} aria-label={`${format(d, { day: 'numeric', month: 'long' })}: ${active ? 'dia ativo' : 'sem atividade concluída'}${d > today ? '' : `, tempo ${known(seconds)}`}`} onClick={() => onPick(d)}>
              <span>{Number(d.slice(8))}</span><i className={`heat h${heat(seconds)}`} aria-hidden>{active && <Check size={15} strokeWidth={3.5} />}</i>
            </button>
          );
        })}
      </div>
      <p className="legend muted small"><span><i className="heat h0"><Check size={13} strokeWidth={3.5} /></i> dia ativo</span><span>Tempo: menos {[1, 2, 3, 4].map((h) => <i key={h} className={`heat h${h}`} />)} mais</span></p>
    </section>
  );
}

export function EvolutionPage({ kind: startKind = 'semana', day: startDay }: { kind?: PeriodKind; day?: string }) {
  const { data, go } = useStore();
  const now = new Date();
  const today = dayKey(now);
  const [kind, setKind] = useState<PeriodKind>(startKind);
  const [day, setDay] = useState(startDay ?? today);
  const [measure, setMeasure] = useState<'tempo' | 'xp'>('tempo');
  const days = daysOf(kind, day);
  const p = summarize(data, trails, days);
  const progress = trailProgress(data, trails);
  const total = Object.values(data.study).flatMap((d) => Object.values(d)).reduce((a, b) => a + b, 0);

  if (progress.length === 0 && Object.keys(data.activity).length === 0 && total === 0) {
    return (
      <main className="page">
        <PageHead title="Evolução" sub="Seu tempo de estudo e o que você aprendeu, por dia, semana ou mês." />
        <div className="empty"><Mark /><p>Conclua a primeira lição e aqui aparecem seus dias ativos, o tempo de estudo, os conceitos aprendidos e o andamento de cada trilha.</p><button className="btn" onClick={() => go({ page: 'trilhas' })}>Ver trilhas</button></div>
      </main>
    );
  }

  const value = (d: (typeof p.days)[number]) => (measure === 'tempo' ? d.seconds : d.xp);
  const top = Math.max(1, ...p.days.map((d) => value(d) ?? 0));
  const valueText = (d: (typeof p.days)[number]) => (measure === 'tempo' ? known(d.seconds) : `${d.xp} XP`);
  const quiet = p.activeDays === 0 && !p.seconds;
  return (
    <main className="page">
      <PageHead title="Evolução" sub="Seu tempo de estudo e o que você aprendeu, por dia, semana ou mês.">
        <Segmented label="Período" value={kind} onChange={setKind} options={[{ value: 'dia', label: 'Dia' }, { value: 'semana', label: 'Semana' }, { value: 'mes', label: 'Mês' }]} />
      </PageHead>

      <section className="panel" aria-label="Resumo do período">
        <div className="row between">
          <h2 className="period" aria-live="polite">{periodTitle(kind, days)}</h2>
          <div className="row tight">
            <button className="icon-btn" aria-label="Período anterior" onClick={() => setDay(shift(kind, day, -1, today))}><ChevronLeft /></button>
            <button className="icon-btn" aria-label="Próximo período" disabled={days.includes(today)} onClick={() => setDay(shift(kind, day, 1, today))}><ChevronRight /></button>
          </div>
        </div>
        <dl className="stats period-stats">
          <div><dt>Tempo de estudo</dt><dd>{known(p.seconds)}</dd></div>
          {kind === 'dia' ? <div><dt>Dia ativo</dt><dd>{p.activeDays ? 'Sim' : 'Não'}</dd></div> : <div><dt>Dias ativos</dt><dd>{p.activeDays}</dd></div>}
          <div><dt>Lições concluídas</dt><dd>{p.lessons}</dd></div>
          <div><dt>Conceitos aprendidos</dt><dd>{p.concepts}</dd></div>
          <div><dt>XP</dt><dd>{p.xp}</dd></div>
        </dl>
        {quiet && <p className="muted">{p.seconds === null ? 'Não há atividade neste período. O tempo de estudo ainda não era registrado.' : 'Não houve atividade neste período.'}</p>}
        {!quiet && kind !== 'dia' && (
          <>
            <Segmented label="Medida do gráfico" value={measure} onChange={setMeasure} options={[{ value: 'tempo', label: 'Tempo por dia' }, { value: 'xp', label: 'XP por dia' }]} />
            <ul className={`bars ${kind}`} style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
              {p.days.map((d) => (
                <li key={d.day} title={`${short(d.day)}: ${valueText(d)}`}>
                  <span aria-hidden className={d.day > today ? 'bar future' : value(d) === null ? 'bar none' : 'bar'} style={{ height: `${((value(d) ?? 0) / top) * 110}px` }} />
                  <small aria-hidden>{kind === 'semana' ? format(d.day, { weekday: 'short' }).replace('.', '') : Number(d.day.slice(8))}</small>
                  {kind === 'semana' && <small aria-hidden>{d.day > today ? '\u00a0' : measure === 'tempo' ? (d.seconds === null ? '–' : timeText(d.seconds)) : d.xp}</small>}
                  <span className="sr">{short(d.day)}: {valueText(d)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        {p.sources.length > 0 && (
          <div className="sources"><h3>Onde foi o tempo</h3>
            <ul>{p.sources.map(([source, s]) => <li key={source}><span>{findTrail(source)?.title ?? OTHER[source] ?? 'Outros'}</span><Meter value={s} max={p.seconds ?? s} label={timeText(s)} color="var(--s1)" /><b>{timeText(s)}</b></li>)}</ul>
          </div>
        )}
        <p className="muted small">O tempo é contado desde {short(data.studySince)}. A contagem pausa quando você sai da janela ou fica 3 minutos sem interagir.</p>
      </section>

      <div className="split evo">
        <Calendar key={day.slice(0, 7)} day={day} days={days} today={today} onPick={(d) => { setKind('dia'); setDay(d); }} />
        <section className="panel learned"><h2>Conceitos aprendidos</h2>
          {p.learned.length === 0 ? <p className="muted">Nenhuma lição concluída pela primeira vez neste período.</p> : p.learned.map((g) => (
            <div key={g.trail.id}><h3><Icon name={g.trail.icon} size={17} /> {g.trail.title}</h3>
              <ul>{g.concepts.map((c) => <li key={`${c.lessonId}${c.stepIndex}`}><button className="linkish" onClick={() => go({ page: 'explicacao', id: c.lessonId, step: c.stepIndex, back: { page: 'evolucao', kind, day } })}>{c.step.concept!.term}</button></li>)}</ul></div>
          ))}
          <p className="muted small">Um conceito entra aqui quando você conclui a lição dele pela primeira vez.</p>
        </section>
      </div>

      {progress.length > 0 && <section><h2>Progresso por trilha</h2>
        <ul className="list progress">{progress.map((t) => (
          <li key={t.trail.id} style={{ '--c': t.trail.color } as React.CSSProperties}><button className="list-main" onClick={() => go({ page: 'trilha', id: t.trail.id })}>
            <Icon name={t.trail.icon} size={26} />
            <span className="grow"><b>{t.trail.title}</b><Meter value={t.done} max={t.trail.lessons.length - t.dismissed} label={`${t.done} de ${t.trail.lessons.length - t.dismissed} lições`} color="var(--ct)" /></span>
            <span><small>Lições</small><b>{t.done} de {t.trail.lessons.length - t.dismissed}</b>{t.dismissed > 0 && <small>{count(t.dismissed, 'dispensada', 'dispensadas')}</small>}</span>
            <span><small>Tempo</small><b>{known(t.seconds)}</b></span>
            <span><small>Desafio</small><b>{t.challenge === null ? 'ainda não' : `${Math.round(t.challenge * 100)}%`}</b></span>
            <span><small>Última conclusão</small><b>{t.last ? new Date(t.last).toLocaleDateString('pt-BR') : 'nenhuma'}</b></span>
          </button></li>
        ))}</ul>
      </section>}

      <section className="panel"><h2>No total</h2>
        <dl className="stats"><div><dt>Tempo registrado</dt><dd>{timeText(total)}</dd></div><div><dt>Lições</dt><dd>{Object.keys(data.lessons).length}</dd></div><div><dt>Trilhas completas</dt><dd>{trails.filter((t) => trailDone(data, t)).length}</dd></div><div><dt>Sequência atual</dt><dd>{count(currentStreak(data.streak, now), 'dia', 'dias')}</dd></div><div><dt>Maior sequência</dt><dd>{count(data.streak.best, 'dia', 'dias')}</dd></div><div><dt>Itens revisados</dt><dd>{data.reviews}</dd></div></dl>
      </section>
    </main>
  );
}
