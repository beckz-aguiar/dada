import { ArrowLeft, Check, Clock, EyeOff, Lightbulb, MessagesSquare, Mic, Pause, Play, X } from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { bank, findChartChallenge, findLesson, findPythonChallenge, findRole, findSqlChallenge, findTopic } from '../content';
import { ACHIEVEMENTS } from '../domain/gamification';
import { jobTitle, SENIORITIES, type Job } from '../domain/interview';
import {
  buildSimulation, CHALLENGE_MINUTES, cutShort, hasAnswers, isComplete, isExpected, MAX_SIMULATIONS, nextStep, patchAnswer, patchItem, pointText, practiceFor, progressOf, promptsOf, removedFrom, reportOf, reviewAnswer, ROUNDS, toReinforce,
  type Answer, type PracticeKind, type Prompt, type Scope, type SimItem, type Simulation, type Step, type TopicResult,
} from '../domain/simulation';
import { lessonsFor } from '../domain/prep';
import { beforeClose, uid, useStore } from '../store';
import type { Outcome } from '../store/progress';
import { CodeBlock, Confirm, Inline, Meter, PageHead, RichText, Segmented } from '../ui/bits';
import { Icon } from '../ui/Icon';
import { PRACTICE } from './Prep';
import { StoryNotes } from './Stories';
import { openLesson } from './Trails';
import { useStudyTime } from './useStudyTime';

// Os ambientes são grandes: só carregam quando o desafio chega.
const TASKS = {
  sql: lazy(() => import('./Sql').then((m) => ({ default: m.SqlTask }))),
  python: lazy(() => import('./PythonChallenge').then((m) => ({ default: m.PythonTask }))),
  graficos: lazy(() => import('./Charts').then((m) => ({ default: m.ChartTask }))),
};

const roundTitle = (id: string) => ROUNDS.find((r) => r.id === id)!.title;
const scopeTitle = (s: Scope) => (s === 'completa' ? 'Simulação completa' : `Rodada: ${roundTitle(s)}`);
const rhythm = (s: Simulation) => (s.guided ? 'com orientação' : 'como na entrevista');
const when = (at: string) => new Date(at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const clockText = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Título, enunciado, solução e nível do desafio, de qualquer ambiente. */
function challengeOf(item: SimItem) {
  if (item.kind === 'sql') { const { challenge: c } = findSqlChallenge(item.id)!; return { title: c.title, ask: c.ask, level: c.level, code: c.solution, why: c.why }; }
  if (item.kind === 'python') { const { challenge: c } = findPythonChallenge(item.id)!; return { title: c.title, ask: c.ask, level: c.level, code: c.solution, why: c.why }; }
  const { challenge: c } = findChartChallenge(item.id)!;
  const right = c.options.find((o) => o.correct)!;
  return { title: c.title, ask: c.ask, level: c.level, conclusion: right.text, why: right.why };
}

function Choice<T extends string>({ name, legend, value, options, onChange }: { name: string; legend: string; value: T; options: { value: T; title: string; text: string; off?: boolean }[]; onChange: (v: T) => void }) {
  return (
    <fieldset className="sim-choice"><legend>{legend}</legend>
      <div className="role-options">{options.map((o) => <label key={o.value} className={o.off ? 'off' : undefined}><input type="radio" name={name} checked={value === o.value} disabled={o.off} onChange={() => onChange(o.value)} /><span><b>{o.title}</b><small>{o.text}</small></span></label>)}</div>
    </fieldset>
  );
}

function Setup({ job }: { job: Job }) {
  const { data, go, saveJob } = useStore();
  const [scope, setScope] = useState<Scope>('completa');
  const [rhythmOf, setRhythm] = useState<'guiada' | 'entrevista'>('guiada');
  const [clock, setClock] = useState(true);
  const [full, setFull] = useState(false);
  const build = (s: Scope, random: () => number) => buildSimulation({ id: uid(), job, role: findRole(job.role)!, bank, jobs: data.jobs, solved: (id) => Boolean(data.solved[id]?.at), scope: s, guided: rhythmOf === 'guiada', clock, now: new Date(), random });
  // Uma montagem de prova diz o que cada rodada terá nesta vaga.
  const counts = useMemo(() => {
    const by = (s: Scope) => { const { items } = build(s, () => 0.5); return Object.fromEntries(ROUNDS.map((r) => [r.id, items.filter((i) => i.round === r.id).length])); };
    return { completa: by('completa'), sozinha: Object.fromEntries(ROUNDS.map((r) => [r.id, by(r.id)[r.id]!])) };
  }, [job, data.jobs]);
  const rounds = ROUNDS.map((r) => ({ ...r, count: scope === 'completa' ? counts.completa[r.id]! : scope === r.id ? counts.sozinha[r.id]! : 0 })).filter((r) => scope === 'completa' || r.id === scope);
  const minutes = rounds.reduce((n, r) => n + r.count * r.minutes, 0);
  const missing = (id: string) => (id === 'pratica' && practiceFor(job).length === 0 ? 'A vaga não pede SQL, Python nem visualização.' : 'Ainda não há perguntas para os assuntos desta vaga.');
  const start = () => {
    const s = build(scope, Math.random);
    saveJob({ ...job, simulations: [s, ...job.simulations].slice(0, MAX_SIMULATIONS) });
    go({ page: 'simulacao', job: job.id, id: s.id });
  };
  return (
    <section className="panel sim-setup"><h2>Nova simulação</h2>
      <Choice<Scope> name="rodadas" legend="O que você quer treinar?" value={scope} onChange={setScope} options={[
        { value: 'completa', title: 'Simulação completa', text: 'As quatro rodadas, como em uma entrevista' },
        ...ROUNDS.map((r) => ({ value: r.id, title: `Só ${r.title.toLowerCase()}`, text: counts.sozinha[r.id] ? r.text : missing(r.id), off: !counts.sozinha[r.id] })),
      ]} />
      <Choice name="ritmo" legend="Em que ritmo?" value={rhythmOf} onChange={setRhythm} options={[
        { value: 'guiada', title: 'Com orientação', text: 'Tem dicas, e você compara cada resposta com o roteiro antes de seguir. Bom para começar.' },
        { value: 'entrevista', title: 'Como na entrevista', text: 'Uma pergunta depois da outra, sem dicas. Os retornos vêm todos no final.' },
      ]} />
      {rhythmOf === 'entrevista' && <label className="toggle"><span><b>Mostrar o tempo de referência</b><small>Passar do tempo não muda o resultado. Dá para ocultar, pausar ou desligar no caminho.</small></span><input type="checkbox" role="switch" checked={clock} onChange={(e) => setClock(e.target.checked)} /></label>}
      <div className="sim-plan"><h3>O que vem pela frente, cerca de {minutes} minutos</h3>
        <ol>{rounds.map((r) => <li key={r.id}><b>{r.title}</b> <span className="muted">{r.count === 0 ? missing(r.id) : `${r.id === 'pratica' ? plural(r.count, 'desafio', 'desafios') : r.id === 'caso' ? plural(r.count, 'caso', 'casos') : plural(r.count, 'pergunta', 'perguntas')}, cerca de ${r.count * r.minutes} min`}</span></li>)}</ol>
      </div>
      <p className="muted small">As perguntas foram escritas pelo Dada para treino. Elas não vêm de nenhuma empresa. Você pode parar quando quiser e continuar depois.</p>
      <div><button className="btn" disabled={rounds.every((r) => r.count === 0)} onClick={() => (job.simulations.length >= MAX_SIMULATIONS ? setFull(true) : start())}><Play size={17} aria-hidden /> Começar</button></div>
      {full && <Confirm title="Substituir a simulação mais antiga?" text={`O Dada guarda até ${MAX_SIMULATIONS} simulações por vaga. Para começar outra, a de ${when(job.simulations.at(-1)!.at)} será apagada, com as respostas dela.`} action="Apagar e começar" onNo={() => setFull(false)} onYes={start} />}
    </section>
  );
}

const scoreText = (r: TopicResult) => [r.total > 0 && `${r.covered} de ${r.total} pontos`, r.tried > 0 && `${r.solved} de ${plural(r.tried, 'desafio', 'desafios')}`].filter(Boolean).join(', ');
const topicTitle = (id: string | null) => (id === null ? 'Conversa e experiências' : (findTopic(id)?.title ?? 'Assunto retirado'));

function Comparison({ done }: { done: Simulation[] }) {
  const shown = done.slice(0, 5).reverse();
  const reports = shown.map(reportOf);
  const names = [...new Set(reports.flatMap((r) => r.map((x) => x.topic)))];
  return (
    <section><h2>Evolução por assunto</h2>
      <p className="muted">{done.length > shown.length ? 'As cinco simulações mais recentes. ' : ''}Os pontos são os que você marcou, e os desafios foram corrigidos pelo Dada. As perguntas mudam de uma simulação para outra.</p>
      <div className="scroll-x" tabIndex={0} role="group" aria-label="Evolução por assunto"><table className="sample sim-table">
        <thead><tr><th scope="col">Assunto</th>{shown.map((s) => <th key={s.id} scope="col">{when(s.at)}</th>)}</tr></thead>
        <tbody>{names.map((t) => <tr key={t ?? 'conversa'}><th scope="row">{topicTitle(t)}</th>{reports.map((r, i) => { const x = r.find((y) => y.topic === t); return <td key={shown[i]!.id}>{x ? scoreText(x) : <span className="muted">sem pergunta</span>}</td>; })}</tr>)}</tbody>
      </table></div>
    </section>
  );
}

export function SimulationsPage({ id }: { id: string }) {
  const { data, go, changeSimulation } = useStore();
  const job = data.jobs.find((j) => j.id === id);
  if (!job) return null;
  const open = job.simulations.find((s) => !s.endedAt);
  const done = job.simulations.filter((s) => s.endedAt);
  const state = open && progressOf(open, bank);
  return (
    <main className="page">
      <button className="back" onClick={() => go({ page: 'preparo', id })}><ArrowLeft size={18} aria-hidden /> Preparo</button>
      <PageHead title="Simular a entrevista" sub={`${jobTitle(job, findRole(job.role)!)}. Treine em voz alta ou por escrito e veja o que já está firme.`} />
      {open && state ? (
        <section className="panel sim-open"><h2>Você tem uma simulação em andamento</h2>
          <p className="muted">{scopeTitle(open.scope)}, {rhythm(open)}. Começou em {when(open.at)}.</p>
          <Meter value={state.done} max={state.total} label="Andamento da simulação" />
          <div className="row wrap"><button className="btn" onClick={() => go({ page: 'simulacao', job: id, id: open.id })}><Play size={17} aria-hidden /> Continuar</button>
            {hasAnswers(open)
              ? !open.cut && <button className="btn ghost" onClick={() => { changeSimulation(id, open.id, cutShort); go({ page: 'simulacao', job: id, id: open.id }); }}>Encerrar com o que respondi</button>
              : <button className="btn ghost" onClick={() => changeSimulation(id, open.id, cutShort)}>Descartar</button>}</div>
        </section>
      ) : <Setup job={job} />}
      {done.length > 1 && <Comparison done={done} />}
      {done.length > 0 && <section><h2>Simulações feitas</h2><ul className="list sims">{done.map((s) => <li key={s.id}><button className="list-main" onClick={() => go({ page: 'relatorio', job: id, id: s.id })}><MessagesSquare size={22} aria-hidden /><span><b>{when(s.at)}</b><small>{scopeTitle(s.scope)}, {rhythm(s)}{s.cut && ', encerrada antes do fim'}</small></span></button></li>)}</ul></section>}
    </main>
  );
}

/** Tempo de referência. Só ele redesenha a cada segundo, e nada é anunciado até o fim do tempo. */
function Timer({ start, minutes, elapsed, onSave, onOff }: { start: number; minutes: number; elapsed: RefObject<number>; onSave: (seconds: number) => void; onOff: () => void }) {
  const [seconds, setSeconds] = useState(start);
  const [paused, setPaused] = useState(false);
  const [hidden, setHidden] = useState(false);
  useEffect(() => { elapsed.current = seconds; }, [seconds, elapsed]);
  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [paused]);
  const save = useRef(onSave);
  save.current = onSave;
  useEffect(() => {
    const flush = () => save.current(elapsed.current);
    beforeClose.add(flush);
    return () => { beforeClose.delete(flush); flush(); };
  }, [elapsed]);
  const over = seconds >= minutes * 60;
  return (
    <div className="sim-clock" role="group" aria-label="Tempo de referência">
      {!hidden && <span className="sim-time"><Clock size={18} aria-hidden /> {clockText(seconds)} <small>de {clockText(minutes * 60)}</small></span>}
      <button className="btn ghost small" onClick={() => setPaused(!paused)}>{paused ? <Play size={15} aria-hidden /> : <Pause size={15} aria-hidden />} {paused ? 'Retomar tempo' : 'Pausar tempo'}</button>
      <button className="btn ghost small" onClick={() => setHidden(!hidden)}>{hidden ? <Clock size={15} aria-hidden /> : <EyeOff size={15} aria-hidden />} {hidden ? 'Mostrar tempo' : 'Ocultar tempo'}</button>
      <button className="btn ghost small" onClick={onOff}>Desligar tempo</button>
      <p role="status">{over && 'O tempo de referência acabou. Conclua no seu ritmo: isso não muda o resultado.'}</p>
    </div>
  );
}

/** O que a pessoa entregou na prática. */
function Work({ item }: { item: SimItem }) {
  const work = item.work.filter((w) => w.text.trim());
  if (work.length === 0) return <p className="muted">Nada foi escrito.</p>;
  return <>{work.map((w, i) => (w.kind === 'code' ? <CodeBlock key={i} code={w.text} /> : <p key={i}>{w.text}</p>))}</>;
}

/** O que a pessoa precisa ter à vista: o caso com os fatos já revelados, a pergunta anterior ou o desafio. */
function Context({ item, part, prompts }: { item: SimItem; part: number; prompts: Prompt[] }) {
  if (item.kind === 'caso') {
    const c = bank.cases.find((x) => x.id === item.id)!;
    return <section className="panel sim-context"><h2>{c.title}</h2><RichText text={c.context} />{prompts.slice(0, part + 1).map((p, i) => p.info && <div key={i} className={i === part ? 'notice' : undefined}>{i === part && <b>Informação nova</b>}<RichText text={p.info} /></div>)}</section>;
  }
  if (item.kind === 'pergunta') return part > 0 ? <p className="muted sim-before">Continuação de: <Inline text={prompts[0]!.ask} /></p> : null;
  return <section className="panel sim-context"><h2>{challengeOf(item).title}</h2><details><summary>Ver o que você entregou</summary><Work item={item} /></details></section>;
}

function Ask({ item, part, prompts, guided, before, elapsed, onChange }: { item: SimItem; part: number; prompts: Prompt[]; guided: boolean; before: boolean; elapsed: RefObject<number>; onChange: (patch: Partial<Answer>) => void }) {
  const a = item.answers[part]!;
  const [text, setText] = useState(a.text);
  const [spoken, setSpoken] = useState(a.text ? a.spoken : before);
  const [hint, setHint] = useState(false);
  const hintBox = useRef<HTMLDivElement>(null);
  // O botão some ao abrir a dica: o foco passa para o texto dela.
  useEffect(() => { if (hint) hintBox.current?.focus(); }, [hint]);
  const send = (unknown: boolean) => onChange({ text: text.trim(), spoken, unknown, answered: true, seconds: elapsed.current });
  return (
    <>
      <Context item={item} part={part} prompts={prompts} />
      <section className="panel sim-answer">
        <Segmented label="Como você quer responder" value={spoken ? 'fala' : 'texto'} options={[{ value: 'fala', label: 'Em voz alta' }, { value: 'texto', label: 'Por escrito' }]} onChange={(v) => { setSpoken(v === 'fala'); onChange({ spoken: v === 'fala' }); }} />
        {spoken && <p className="notice sim-mic"><Mic size={20} aria-hidden /> <span>Responda em voz alta, como faria na entrevista. Nada é gravado: o Dada não usa o microfone.</span></p>}
        <label>{spoken ? <>Pontos que você disse <small className="muted">opcional, ajuda na hora de comparar</small></> : 'Sua resposta'}
          <textarea rows={spoken ? 3 : 8} maxLength={6000} value={text} onChange={(e) => { setText(e.target.value); onChange({ text: e.target.value, spoken }); }} /></label>
        {guided && (hint ? <div ref={hintBox} tabIndex={-1} className="notice"><RichText text={prompts[part]!.hint} /></div> : <div><button className="btn ghost small" onClick={() => setHint(true)}><Lightbulb size={17} aria-hidden /> Ver dica</button></div>)}
        {guided && item.round === 'conversa' && <StoryNotes />}
        <div className="row wrap"><button className="btn" disabled={!spoken && !text.trim()} onClick={() => send(false)}>{spoken ? 'Terminei de falar' : 'Responder'}</button><button className="btn ghost" onClick={() => send(true)}>Não sei</button></div>
      </section>
    </>
  );
}

const FROM_TEXT = { pleno: 'esperado a partir de Pleno', senior: 'esperado para Sênior' } as const;

function Points({ prompt, seniority, marked, onMark }: { prompt: Prompt; seniority: Simulation['seniority']; marked: number[]; onMark?: (points: number[]) => void }) {
  return (
    <ul className="sim-points">{prompt.points.map((p, i) => {
      const from = typeof p === 'string' ? null : FROM_TEXT[p.from];
      const body = <span><Inline text={pointText(p)} />{from && <small className="muted">{isExpected(p, seniority) ? from : `${from}, um extra na sua vaga`}</small>}</span>;
      const on = marked.includes(i);
      return <li key={i}>{onMark ? <label><input type="checkbox" checked={on} onChange={(e) => onMark(e.target.checked ? [...marked, i] : marked.filter((x) => x !== i))} />{body}</label>
        : <div>{on ? <Check size={18} aria-hidden /> : <span className="sim-dot" aria-hidden />}{body}{on && <span className="sr">, contemplado</span>}</div>}</li>;
    })}</ul>
  );
}

function Given({ answer }: { answer: Answer }) {
  if (answer.unknown) return <p>Você respondeu <b>Não sei</b>.{answer.text && <> Anotou: {answer.text}</>}</p>;
  if (!answer.text) return <p className="muted">Você respondeu em voz alta, sem anotações.</p>;
  return <><p className="sim-text">{answer.text}</p>{answer.spoken && <small className="muted">Anotações do que você disse em voz alta.</small>}</>;
}

function Example({ prompt }: { prompt: Prompt }) {
  return (
    <div className="sim-example"><h3>Um exemplo de resposta</h3><RichText text={prompt.example} />
      <p className="muted small">É só uma possibilidade. Outro caminho pode ser tão bom quanto, e os pontos não pedem as mesmas palavras.</p>
      <h3>Deslizes comuns</h3><RichText text={prompt.slips.map((x) => `- ${x}`).join('\n')} /></div>
  );
}

function Review({ s, item, part, prompts, onDone }: { s: Simulation; item: SimItem; part: number; prompts: Prompt[]; onDone: (points: number[]) => void }) {
  const [points, setPoints] = useState<number[]>([]);
  const a = item.answers[part]!;
  const p = prompts[part]!;
  return (
    <>
      <Context item={item} part={part} prompts={prompts} />
      <div className="sim-review">
        <section className="panel"><h2>Sua resposta</h2><Given answer={a} /></section>
        <section className="panel"><h2>O que uma boa resposta traz</h2>
          {a.unknown ? <><p className="muted">Não saber faz parte. Leia com calma, porque isto pode aparecer de novo.</p><Points prompt={p} seniority={s.seniority} marked={[]} />
            <div className="notice"><b>Como dizer isso na entrevista</b><p>“Ainda não trabalhei com isso. Pelo que entendo, tem a ver com... Para responder com segurança, eu começaria verificando...” Dizer até onde você sabe vale mais do que inventar.</p></div></>
            : <><p className="muted">Marque o que a sua resposta teve. Esta avaliação é sua: o Dada não corrige texto.</p><Points prompt={p} seniority={s.seniority} marked={points} onMark={setPoints} /></>}
        </section>
      </div>
      <section className="panel"><Example prompt={p} /></section>
      <div><button className="btn" onClick={() => onDone(points)}>Continuar</button></div>
    </>
  );
}

function SolutionView({ item }: { item: SimItem }) {
  const c = challengeOf(item);
  return (
    <>
      <p className={item.solved ? 'sim-graded ok' : 'sim-graded'}>{item.solved ? <Check size={20} aria-hidden /> : <X size={20} aria-hidden />} {item.solved ? 'Resolvido. O resultado bate com o esperado.' : 'Não resolvido desta vez.'} <small>Corrigido pelo Dada</small></p>
      <RichText text={c.ask} />
      <h3>O que você entregou</h3><Work item={item} />
      <h3>{'code' in c ? 'Uma solução possível' : 'A conclusão que os dados sustentam'}</h3>{'code' in c ? <CodeBlock code={c.code!} /> : <p><b>{c.conclusion}</b></p>}
      <RichText text={c.why} />
    </>
  );
}

function position(s: Simulation, step: Step): string {
  const item = s.items[step.item]!;
  const same = s.items.filter((i) => i.round === item.round);
  const what = item.round === 'pratica' ? 'desafio' : item.round === 'caso' ? 'caso' : 'pergunta';
  const at = [roundTitle(item.round), same.length > 1 && `${what} ${same.indexOf(item) + 1} de ${same.length}`];
  if ('part' in step && item.kind === 'caso') at.push(`etapa ${step.part + 1} de ${item.answers.length}`);
  else if ('part' in step && step.part > 0) at.push('continuação');
  else if ('part' in step && item.round === 'pratica') at.push('explicação');
  return `${step.kind === 'review' || step.kind === 'solution' ? 'Retorno: ' : ''}${at.filter(Boolean).join(', ')}`;
}

export function SimulationPage({ job: jobId, id }: { job: string; id: string }) {
  const s = useStore((x) => x.data.jobs.find((j) => j.id === jobId)?.simulations.find((y) => y.id === id));
  const { go, changeSimulation, finish, notify } = useStore.getState();
  useStudyTime('entrevistas');
  const elapsed = useRef(0);
  const title = useRef<HTMLHeadingElement>(null);
  const step = s && !s.endedAt ? nextStep(s, bank) : null;
  const key = step ? `${step.kind}-${step.item}-${'part' in step ? step.part : ''}` : '';
  useEffect(() => { title.current?.focus({ preventScroll: true }); title.current?.closest('.session-body')?.scrollTo(0, 0); }, [key]);
  useEffect(() => {
    if (step) return;
    const now = useStore.getState().data.jobs.find((j) => j.id === jobId)?.simulations.find((y) => y.id === id);
    if (!now || now.endedAt) return;
    changeSimulation(jobId, id, (x) => ({ ...x, endedAt: new Date().toISOString() }));
    // Encerrada antes do fim, fica guardada, mas não conta como concluída.
    const outcome = now.cut ? undefined : finish({ kind: 'interview', full: isComplete(now) });
    go({ page: 'relatorio', job: jobId, id, outcome });
  }, [step, jobId, id, changeSimulation, finish, go]);
  if (!s || !step) return null;

  const change = (fn: (x: Simulation) => Simulation) => changeSimulation(jobId, id, fn);
  const item = s.items[step.item]!;
  const prompts = promptsOf(bank, item)!;
  const part = 'part' in step ? step.part : 0;
  const { done, total } = progressOf(s, bank);
  const removed = removedFrom(s, bank);
  const practice = item.kind in TASKS;
  const Task = practice ? TASKS[item.kind as PracticeKind] : null;
  const timed = s.clock && (step.kind === 'ask' || step.kind === 'solve');
  const saveTime = (seconds: number) => change((x) => (step.kind === 'solve' ? patchItem(x, step.item, { seconds }) : patchAnswer(x, step.item, part, { seconds })));
  const heading: ReactNode = step.kind === 'solve' || step.kind === 'solution' ? challengeOf(item).title : <Inline text={prompts[part]!.ask} />;
  /** Quem respondeu em voz alta continua em voz alta. */
  const before = s.items.flatMap((i) => i.answers).filter((a) => a.answered).at(-1)?.spoken ?? true;
  return (
    <div className="session sim">
      <header>
        <button className="icon-btn" aria-label="Sair" title="Sair e continuar depois" onClick={() => { go({ page: 'simulacoes', id: jobId }); notify('Sua simulação está guardada. Continue quando quiser.'); }}><X /></button>
        <Meter value={done} max={total} label="Andamento da simulação" />
      </header>
      <div className="session-body"><main className={step.kind === 'solve' ? 'page wide' : 'page'}>
        {timed && <Timer key={`tempo-${key}`} start={step.kind === 'solve' ? item.seconds : item.answers[part]!.seconds} minutes={step.kind === 'solve' ? CHALLENGE_MINUTES[challengeOf(item).level] : prompts[part]!.minutes} elapsed={elapsed} onSave={saveTime} onOff={() => change((x) => ({ ...x, clock: false }))} />}
        <h1 ref={title} tabIndex={-1} className="sim-title"><span>{position(s, step)}</span> {heading}</h1>
        {removed > 0 && <p className="notice">{removed === 1 ? 'Uma pergunta desta simulação não faz mais parte do Dada e foi pulada.' : `${removed} perguntas desta simulação não fazem mais parte do Dada e foram puladas.`}</p>}
        {step.kind === 'ask' && <Ask key={key} item={item} part={part} prompts={prompts} guided={s.guided} before={before} elapsed={elapsed} onChange={(patch) => change((x) => patchAnswer(x, step.item, part, s.clock ? patch : { ...patch, ...('seconds' in patch && { seconds: 0 }) }))} />}
        {step.kind === 'review' && <Review key={key} s={s} item={item} part={part} prompts={prompts} onDone={(points) => change((x) => reviewAnswer(x, step.item, part, prompts[part]!, points))} />}
        {step.kind === 'solve' && Task && <Suspense fallback={<p className="muted" role="status">Abrindo o ambiente…</p>}><Task key={key} id={item.id} guided={s.guided} work={item.work} onWork={(work) => change((x) => patchItem(x, step.item, { work }))}
          // Com orientação, quem acertou já viu o retorno na própria tela.
          onDone={(solved) => change((x) => patchItem(x, step.item, { solved, seen: s.guided && solved }))} /></Suspense>}
        {step.kind === 'solution' && <><section className="panel sim-solution"><SolutionView item={item} /></section><div><button className="btn" onClick={() => change((x) => patchItem(x, step.item, { seen: true }))}>Continuar</button></div></>}
      </main></div>
    </div>
  );
}

/** Próxima ação para um assunto: lição que falta, resumo ou treino. */
function Actions({ topic, job }: { topic: string | null; job: Job }) {
  const { data, go } = useStore();
  if (topic === null) return <button className="btn ghost small" onClick={() => go({ page: 'historias' })}>Escrever uma história</button>;
  const t = findTopic(topic);
  if (!t) return null;
  const fit = lessonsFor(t, job, { level: (l) => findLesson(l)!.lesson.level });
  const lesson = fit.find((l) => !(l in data.lessons)) ?? fit.at(-1);
  return (
    <>
      {lesson && <button className="btn ghost small" onClick={() => openLesson(lesson)}>Lição: {findLesson(lesson)!.lesson.title}</button>}
      {t.summary && <button className="btn ghost small" onClick={() => go({ page: 'resumo', id: t.id })}>Resumo de {t.title}</button>}
      {t.practice && <button className="btn ghost small" onClick={() => go(PRACTICE[t.practice!].route)}>{PRACTICE[t.practice].title}</button>}
    </>
  );
}

function Group({ title, text, results, job }: { title: string; text: string; results: TopicResult[]; job: Job }) {
  if (results.length === 0) return null;
  return (
    <section><h2>{title}</h2><p className="muted">{text}</p>
      <ul className="sim-topics">{results.map((r) => (
        <li key={r.topic ?? 'conversa'} className="panel"><h3>{topicTitle(r.topic)}</h3>
          <dl>{r.total > 0 && <div><dt>Avaliado por você</dt><dd>{r.covered} de {r.total} pontos</dd></div>}{r.tried > 0 && <div><dt>Corrigido pelo Dada</dt><dd>{r.solved} de {plural(r.tried, 'desafio resolvido', 'desafios resolvidos')}</dd></div>}</dl>
          {r.early && <p className="small">Foi uma pergunta só. É cedo para concluir sobre este assunto.</p>}
          {r.weak && <div className="row wrap"><Actions topic={r.topic} job={job} /></div>}
        </li>
      ))}</ul>
    </section>
  );
}

function Reread({ s }: { s: Simulation }) {
  const time = (seconds: number, minutes?: number) => seconds > 0 && <small className="muted">Tempo usado: {clockText(seconds)}{minutes && `, com referência de ${clockText(minutes * 60)}`}.</small>;
  return (
    <section><h2>Suas respostas</h2>
      <ul className="sim-reread">{s.items.map((item, i) => {
        const prompts = promptsOf(bank, item);
        const answers = item.answers.flatMap((a, part) => (a.answered ? [{ a, p: prompts?.[part] }] : []));
        if (answers.length === 0 && item.solved === null) return null;
        const name = !prompts ? 'Pergunta que não faz mais parte do Dada' : item.kind === 'caso' ? bank.cases.find((c) => c.id === item.id)!.title : item.kind === 'pergunta' ? prompts[0]!.ask.replaceAll('`', '') : challengeOf(item).title;
        return (
          <li key={i} className="panel"><details><summary><span className="muted">{roundTitle(item.round)}</span> {name}</summary>
            {item.solved !== null && prompts && <div className="sim-one"><SolutionView item={item} />{time(item.seconds, CHALLENGE_MINUTES[challengeOf(item).level])}</div>}
            {item.solved !== null && !prompts && <div className="sim-one"><Work item={item} /></div>}
            {answers.map(({ a, p }, n) => <div key={n} className="sim-one">{p && (n > 0 || item.kind !== 'pergunta') && <h3><Inline text={p.ask} /></h3>}<Given answer={a} />{time(a.seconds, p?.minutes)}{p && <details><summary>Roteiro e exemplo</summary><Points prompt={p} seniority={s.seniority} marked={a.points} /><Example prompt={p} /></details>}</div>)}
          </details></li>
        );
      })}</ul>
    </section>
  );
}

export function ReportPage({ job: jobId, id, outcome }: { job: string; id: string; outcome?: Outcome }) {
  const { data, go, saveJob, notify } = useStore();
  const job = data.jobs.find((j) => j.id === jobId);
  const s = job?.simulations.find((x) => x.id === id);
  if (!job || !s) return null;
  const results = reportOf(s);
  const removed = removedFrom(s, bank);
  const offer = toReinforce(s, job);
  const include = (topic: string) => {
    saveJob({ ...job, topics: { ...job.topics, [topic]: job.topics[topic] === 3 ? 2 : job.topics[topic]! }, skipped: job.skipped.filter((t) => t !== topic) });
    notify(`${topicTitle(topic)} entrou no preparo.`);
  };
  const earned = ACHIEVEMENTS.filter((a) => outcome?.achievements.includes(a.id));
  return (
    <main className="page sim-report">
      <button className="back" onClick={() => go({ page: 'simulacoes', id: jobId })}><ArrowLeft size={18} aria-hidden /> Simulações</button>
      <PageHead title="Relatório da simulação" sub={`${scopeTitle(s.scope)} para ${SENIORITIES.find((x) => x.id === s.seniority)!.title}, ${rhythm(s)}, em ${when(s.at)}${s.cut ? '. Encerrada antes do fim' : ''}.`}>
        <button className="btn" onClick={() => go({ page: 'preparo', id: jobId })}>Ir para o preparo</button>
      </PageHead>
      {outcome && <p className="notice" role="status"><b>Simulação concluída!{outcome.xp > 0 && ` +${outcome.xp} XP`}</b><span>Hoje conta como dia ativo.{isComplete(s) && outcome.xp === 0 && ' O XP de entrevista vale uma vez por dia.'}</span>{earned.map((a) => <span key={a.id}><Icon name={a.icon} size={18} /> Conquista: {a.title}.</span>)}</p>}
      <p className="muted">Este relatório mostra onde treinar. Ele não é uma nota nem diz a chance de você passar.</p>
      {removed > 0 && <p className="notice">{plural(removed, 'pergunta foi pulada', 'perguntas foram puladas')}, porque não fazem mais parte do Dada.</p>}
      <Group title="Para reforçar" text="Aqui faltaram pontos que uma boa resposta traz. Cada assunto tem um próximo passo." job={job} results={results.filter((r) => r.weak)} />
      <Group title="Já está firme" text="Você marcou a maior parte dos pontos ou resolveu os desafios." job={job} results={results.filter((r) => !r.weak)} />
      {offer.length > 0 && <section className="panel sim-offer"><h2>Atualizar o seu preparo?</h2><p className="muted">Você tinha marcado que usa estes assuntos com segurança, ou tirou-os do preparo. Se quiser, eles voltam a ter uma etapa completa.</p><ul>{offer.map((t) => <li key={t}><b>{topicTitle(t)}</b><button className="btn ghost small" aria-label={`Incluir ${topicTitle(t)} no preparo`} onClick={() => include(t)}>Incluir no preparo</button></li>)}</ul></section>}
      <Reread s={s} />
    </main>
  );
}
