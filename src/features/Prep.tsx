import { ArrowLeft, BookOpen, BriefcaseBusiness, Check, Dumbbell, FileText, MessagesSquare, Pencil, SkipForward, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { findLesson, findRole, findTopic, missions, bases, chartChallenges, pythonChallenges, sqlChallenges, topics } from '../content';
import { dayKey } from '../domain/gamification';
import { jobTitle, type Job } from '../domain/interview';
import { buildPrep, daysBetween, isActive, PRACTICE_GOAL, splitByTime, type Known, type Practice, type PrepItem, type PrepStep } from '../domain/prep';
import { timeText } from '../domain/study';
import { useStore, type Route } from '../store';
import { dismissed } from '../store/progress';
import type { Data } from '../store/schema';
import { Meter, PageHead, RichText } from '../ui/bits';
import { openLesson } from './Trails';
import { useStudyTime } from './useStudyTime';

export const PRACTICE: Record<Practice, { title: string; ids: () => string[]; route: Route }> = {
  sql: { title: 'Desafios de SQL', ids: () => bases.flatMap((b) => sqlChallenges(b.id)).map((c) => c.id), route: { page: 'desafios-sql', id: bases[0]!.id } },
  python: { title: 'Desafios de Python', ids: () => bases.flatMap((b) => pythonChallenges(b.id)).map((c) => c.id), route: { page: 'desafios-python', id: bases[0]!.id } },
  graficos: { title: 'Desafios de gráficos', ids: () => bases.flatMap((b) => chartChallenges(b.id)).map((c) => c.id), route: { page: 'desafios-graficos', id: bases[0]!.id } },
  git: { title: 'Missões de Git', ids: () => missions.map((m) => m.id), route: { page: 'missoes-git' } },
};

const knownOf = (d: Data): Known => ({
  level: (id) => findLesson(id)!.lesson.level,
  lesson: (id) => (id in d.lessons ? 'done' : id in dismissed(d, findLesson(id)!.trail) ? 'dismissed' : null),
  solved: (p) => PRACTICE[p].ids().filter((id) => d.solved[id]?.at).length,
  read: d.read,
});

/** Etapas da vaga e o andamento, sem contar as puladas. */
function prepOf(d: Data, job: Job) {
  const all = buildPrep(job, findRole(job.role)!, topics, knownOf(d));
  const steps = all.filter((s) => !job.skipped.includes(s.topic.id));
  return { steps, skipped: all.filter((s) => job.skipped.includes(s.topic.id)), done: steps.filter((s) => s.done).length };
}

/** Atalho em Hoje para a vaga mais recente que ainda pede preparo. */
export function PrepShortcut() {
  const { data, go } = useStore();
  const job = data.jobs.find((j) => isActive(j, dayKey(new Date())));
  if (!job) return null;
  const { steps, done } = prepOf(data, job);
  return (
    <button className="panel prep-shortcut" onClick={() => go({ page: 'preparo', id: job.id })}>
      <BriefcaseBusiness aria-hidden /><span><b>Preparo: {jobTitle(job, findRole(job.role)!)}</b><small>{done} de {steps.length} etapas prontas</small></span>
      <Meter value={done} max={steps.length} label="Etapas do preparo" />
    </button>
  );
}

function Item({ item }: { item: PrepItem }) {
  const go = useStore((s) => s.go);
  const view = {
    lesson: () => { const { lesson, trail } = findLesson(item.id)!; return { icon: <BookOpen size={20} aria-hidden />, title: lesson.title, detail: `Lição de ${trail.title}`, open: () => openLesson(item.id) }; },
    practice: () => ({ icon: <Dumbbell size={20} aria-hidden />, title: PRACTICE[item.id as Practice].title, detail: item.kind === 'practice' && item.solved < PRACTICE_GOAL ? `Resolva ${PRACTICE_GOAL}. Já foram ${item.solved}.` : 'Treino', open: () => go(PRACTICE[item.id as Practice].route) }),
    summary: () => ({ icon: <FileText size={20} aria-hidden />, title: `Resumo de ${findTopic(item.id)!.title}`, detail: 'O principal para conversar sobre o assunto', open: () => go({ page: 'resumo', id: item.id }) }),
  }[item.kind]();
  const state = !item.done ? null : item.kind === 'lesson' && item.dismissed ? 'Dispensada' : item.kind === 'summary' ? 'Lido' : item.kind === 'practice' ? 'Praticado' : 'Concluída';
  return <li><button className="prep-item" onClick={view.open}>{view.icon}<span><b>{view.title}</b><small>{view.detail}</small></span>{state && <em className="state done"><Check size={16} aria-hidden /> {state}</em>}</button></li>;
}

function Step({ step, at, open, onSkip }: { step: PrepStep; at: number; open: boolean; onSkip: () => void }) {
  // Só a abertura inicial é sugerida; depois quem decide é a pessoa.
  const [start] = useState(open);
  return (
    <li className={step.done ? 'panel prep-step done' : 'panel prep-step'}>
      <span className="prep-at" aria-hidden>{step.done ? <Check size={20} /> : at}</span>
      <div>
        <h3>{step.topic.title}{step.done && <span className="sr">, etapa pronta</span>}</h3>
        <p className="muted">{step.reason}</p>
        {step.topic.lessons.length === 0 && !step.review && <p className="small">O Dada ainda não tem lição sobre isso. O resumo ajuda na conversa, mas não substitui praticar com a ferramenta.</p>}
        <details open={start}>
          <summary>{step.items.length === 1 ? '1 atividade' : `${step.items.length} atividades`}{!step.done && `, cerca de ${timeText(step.minutes * 60)}`}<span className="sr"> em {step.topic.title}</span></summary>
          <ul>{step.items.map((i) => <Item key={`${i.kind}-${i.id}`} item={i} />)}</ul>
        </details>
      </div>
      {!step.done && <button className="btn ghost small" aria-label={`Pular ${step.topic.title}`} onClick={onSkip}><SkipForward size={16} aria-hidden /> Pular</button>}
    </li>
  );
}

function when(date: string, today: string) {
  const days = daysBetween(today, date);
  return days === 0 ? 'A entrevista é hoje.' : days === 1 ? 'A entrevista é amanhã.' : `A entrevista é daqui a ${days} dias.`;
}

export function PrepPage({ id }: { id: string }) {
  const { data, go, saveJob, notify } = useStore();
  const job = data.jobs.find((j) => j.id === id)!;
  const role = findRole(job.role)!;
  const today = dayKey(new Date());
  const { steps, skipped, done } = prepOf(data, job);
  const { essential, later } = splitByTime(steps, job.date, today);
  const next = steps.find((s) => !s.done);
  const past = job.date !== null && job.date < today;
  const patch = (p: Partial<Job>) => saveJob({ ...job, ...p });
  const list = (part: PrepStep[], from: number) => <ol className="prep-list">{part.map((s, i) => <Step key={s.topic.id} step={s} at={from + i + 1} open={s === next} onSkip={() => { patch({ skipped: [...job.skipped, s.topic.id] }); notify(`Etapa pulada: ${s.topic.title}.`, { label: 'Desfazer', run: () => patch({ skipped: job.skipped }) }); }} />)}</ol>;
  return (
    <main className="page">
      <button className="back" onClick={() => go({ page: 'entrevistas' })}><ArrowLeft size={18} aria-hidden /> Entrevistas</button>
      <PageHead title={jobTitle(job, role)} sub={[job.name.trim() && jobTitle({ ...job, name: '' }, role), job.company.trim()].filter(Boolean).join(' · ') || undefined}>
        <button className="btn ghost" onClick={() => go({ page: 'vaga', id })}><Pencil size={17} aria-hidden /> Editar vaga</button>
      </PageHead>
      {(past || job.archived) && (
        <section className="panel prep-past"><h2>{job.archived ? 'Esta vaga está arquivada' : 'A entrevista já passou'}</h2>
          <label>Como foi? <small className="muted">opcional</small><textarea rows={3} maxLength={4000} value={job.note} onChange={(e) => patch({ note: e.target.value })} placeholder="O que perguntaram, o que você quer estudar melhor" /></label>
          <div className="row wrap"><button className="btn ghost small" onClick={() => go({ page: 'vaga', id })}>Mudar a data</button>
            <button className="btn ghost small" onClick={() => patch({ archived: !job.archived })}>{job.archived ? 'Trazer de volta' : 'Arquivar vaga'}</button></div>
        </section>
      )}
      <section className="panel prep-progress">
        <div><b>{done} de {steps.length} etapas prontas</b><p className="muted">{steps.length === 0 ? 'Todas as etapas foram puladas.' : !next ? 'Você passou por tudo o que está na lista.' : 'O que mais pesa na vaga e você menos conhece vem primeiro, sempre com a base antes.'}{job.date && !past && ` ${when(job.date, today)}`}</p></div>
        <Meter value={done} max={steps.length} label="Etapas do preparo" />
      </section>
      {later.length === 0 ? steps.length > 0 && <section><h2>Seu preparo</h2>{list(steps, 0)}</section> : <>
        <section><h2>O essencial</h2><p className="muted">Contando cerca de uma hora por dia, comece por aqui.</p>{list(essential, 0)}</section>
        <section><h2>Se der tempo</h2>{list(later, essential.length)}</section>
      </>}
      <section><h2>Simulação</h2><ul className="list"><li><button className="list-main" onClick={() => go({ page: 'simulacoes', id })}><MessagesSquare size={24} aria-hidden /><span><b>Simular a entrevista</b><small>{job.simulations.some((s) => !s.endedAt) ? 'Há uma simulação em andamento' : job.simulations.length ? `${job.simulations.length === 1 ? '1 simulação feita' : `${job.simulations.length} simulações feitas`}. Veja a evolução ou faça outra.` : 'Mostra o que já está firme e o que reforçar. Dá para fazer antes de terminar as etapas.'}</small></span></button></li></ul></section>
      {skipped.length > 0 && <section><h2>Etapas puladas</h2><ul className="list">{skipped.map((s) => <li key={s.topic.id}><span className="prep-skipped">{s.topic.title}</span><button className="btn ghost small" aria-label={`Trazer ${s.topic.title} de volta`} onClick={() => patch({ skipped: job.skipped.filter((x) => x !== s.topic.id) })}><Undo2 size={16} aria-hidden /> Trazer de volta</button></li>)}</ul></section>}
    </main>
  );
}

/** Resumo de um assunto que o Dada não ensina, ou ensina só em parte. */
export function SummaryPage({ id }: { id: string }) {
  const { data, go, update, fromPrep } = useStore();
  useStudyTime('entrevistas');
  const topic = findTopic(id)!;
  const leave = () => go(fromPrep ? { page: 'preparo', id: fromPrep } : { page: 'entrevistas' });
  const read = data.read.includes(id);
  return (
    <main className="page">
      <button className="back" onClick={leave}><ArrowLeft size={18} aria-hidden /> Preparo</button>
      <PageHead title={topic.title} sub="Resumo para entrevista" />
      <article className="panel summary-text"><RichText text={topic.summary!} /></article>
      <div><button className="btn" onClick={() => { if (!read) update((d) => ({ ...d, read: [...d.read, id] })); leave(); }}>{read ? 'Voltar ao preparo' : 'Já li'}</button></div>
    </main>
  );
}
