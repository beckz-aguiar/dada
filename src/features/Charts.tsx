import { ArrowDown, ArrowLeft, ArrowUp, Check, Lightbulb, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { findBase, findChartChallenge } from '../content';
import type { Base, Subject, SubjectField } from '../domain/bases';
import {
  active, advice, challengeChart, chartData, chartQuery, chartTitle, CHART_TYPES, fieldsFor, fitting, GRAINS, groupable, MAX_CHARTS, OPS, problem, sharedFields, startChart, valuesQuery,
  type Board, type Chart, type ChartData, type Filter, type Grain, type Measure, type Op,
} from '../domain/chart';
import { shuffle } from '../domain/exercise';
import { LEVELS } from '../domain/sql';
import { SqlLab } from '../sql/lab';
import { uid, useStore } from '../store';
import type { Outcome } from '../store/progress';
import { Confirm, Dialog, PageHead, RichText, Segmented } from '../ui/bits';
import { play } from '../ui/sound';
import { Hints, TaskActions, TaskVerdict, type TaskProps } from './ChallengeParts';
import { ChartHead } from './ChartLists';
import { ChartView } from './ChartView';
import { useStudyTime } from './useStudyTime';

/** Último gráfico de cada exploração, enquanto o programa estiver aberto. */
const drafts = new Map<string, Chart>();

function useChartLab(base: Base, study = 'treino-graficos') {
  const [lab, setLab] = useState<SqlLab | null>(null);
  useStudyTime(study);
  useEffect(() => {
    const l = new SqlLab(base);
    setLab(l);
    return () => l.close();
  }, [base]);
  return lab;
}

type Loaded = { key: string; data?: ChartData; error?: boolean };

/** Calcula o gráfico; enquanto o novo não chega, mantém o anterior na tela. */
function ChartPanel({ lab, base, chart: c, title, extra = [], height, notes = false }: { lab: SqlLab | null; base: Base; chart: Chart; title?: string; extra?: Filter[]; height?: number; notes?: boolean }) {
  const s = base.subjects.find((x) => x.id === c.subject);
  const missing = s ? problem(s, c) : 'Este gráfico usa um assunto que não existe mais.';
  const key = JSON.stringify([c, extra]);
  const [loaded, setLoaded] = useState<(Loaded & { chart: Chart }) | null>(null);
  useEffect(() => {
    if (!lab || !s || missing) return;
    let on = true;
    const load = async (): Promise<Loaded> => {
      try {
        const [rows, totals] = await lab.query([chartQuery(s, c, extra), chartQuery(s, c, extra, false)]);
        return { key, data: chartData(s, c, rows!, totals!) };
      } catch { return { key, error: true }; }
    };
    load().then((r) => { if (on) setLoaded({ ...r, chart: c }); });
    return () => { on = false; };
    // A chave resume o gráfico e os filtros.
  }, [lab, key, missing]);
  if (missing) return <p className="notice">{missing}</p>;
  if (!loaded) return <p className="muted" role="status">Calculando…</p>;
  if (loaded.error && loaded.key === key) return <p className="notice bad" role="alert">Não foi possível calcular este gráfico. Reveja os campos e os filtros.</p>;
  if (!loaded.data) return null;
  const comments = notes ? advice(s!, loaded.chart, loaded.data) : [];
  return (
    <div className={loaded.key === key ? '' : 'stale'} data-ready={loaded.key === key}>
      <ChartView key={loaded.chart.type} s={s!} c={loaded.chart} data={loaded.data} title={title || chartTitle(s!, loaded.chart)} height={height} />
      {notes && <div className="advice" role="status">{comments.length > 0 && <><h3>Para ler melhor</h3><ul>{comments.map((x) => <li key={x}>{x}</li>)}</ul></>}</div>}
    </div>
  );
}

function Select<T extends string>({ label, value, options, onChange, empty }: { label: string; value: T | null; options: { value: T; label: string }[]; onChange: (v: T) => void; empty?: string }) {
  const id = useId();
  const known = options.some((o) => o.value === value);
  return (
    <div className="field"><label htmlFor={id}>{label}</label>
      <select id={id} value={known ? value! : ''} onChange={(e) => onChange(e.target.value as T)}>
        {(!known || empty) && <option value="" disabled>{empty ?? 'Escolha'}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}
const optionsOf = (fields: SubjectField[]) => fields.map((f) => ({ value: f.name, label: f.title }));
const entries = <T extends string>(o: Record<T, string>) => (Object.keys(o) as T[]).map((value) => ({ value, label: o[value] }));

function MeasureInput({ s, label, value, onChange }: { s: Subject; label: string; value: Measure | null; onChange: (m: Measure) => void }) {
  const m = value ?? { op: 'avg' as Op, field: null, per: null };
  const setOp = (op: Op) => {
    const allowed = (name: string | null) => (fieldsFor(s, op).some((f) => f.name === name) ? name : null);
    onChange({ op, field: allowed(m.field), per: op === 'ratio' ? allowed(m.per) : null });
  };
  const fields = optionsOf(fieldsFor(s, m.op));
  return (
    <fieldset><legend>{label}</legend>
      <Select label="Cálculo" value={value && m.op} options={entries(OPS)} onChange={setOp} />
      {value && m.op !== 'count' && <Select label={m.op === 'ratio' ? 'Soma de' : 'Campo'} value={m.field} options={fields} onChange={(field) => onChange({ ...m, field })} />}
      {value && m.op === 'ratio' && <Select label="Dividida pela soma de" value={m.per} options={fields} onChange={(per) => onChange({ ...m, per })} />}
    </fieldset>
  );
}

/** Filtros por lista de valores ou por período. */
function Filters({ lab, subjects, fields, value, onChange }: { lab: SqlLab | null; subjects: Subject[]; fields: SubjectField[]; value: Filter[]; onChange: (f: Filter[]) => void }) {
  const [values, setValues] = useState<Record<string, string[]>>({});
  const names = value.map((f) => f.field).join();
  const source = subjects.map((s) => s.id).join();
  useEffect(() => {
    if (!lab || !names) return;
    let on = true;
    const lists = names.split(',').filter((n) => fields.some((f) => f.name === n && f.kind === 'dimension'));
    lab.query(lists.flatMap((n) => subjects.map((s) => valuesQuery(s, n)))).then((out) => {
      if (on) setValues(Object.fromEntries(lists.map((n, i) => [n, [...new Set(out.slice(i * subjects.length, (i + 1) * subjects.length).flat().map((r) => String(r[0])))].sort((a, b) => a.localeCompare(b, 'pt-BR'))])));
    }, () => {});
    return () => { on = false; };
  }, [lab, names, source]);
  const set = (next: Filter) => onChange(value.map((f) => (f.field === next.field ? next : f)));
  const free = fields.filter((f) => !value.some((x) => x.field === f.name));
  return (
    <div className="filters">
      {value.map((f) => {
        const field = fields.find((x) => x.name === f.field);
        if (!field) return null;
        const chosen = f.values ?? [];
        return (
          <fieldset key={f.field}><legend>{field.title}</legend>
            <button type="button" className="icon-btn remove" aria-label={`Remover filtro ${field.title}`} title="Remover filtro" onClick={() => onChange(value.filter((x) => x !== f))}><X size={17} /></button>
            {field.kind === 'date' ? (
              <div className="dates">
                <label className="field">De<input type="date" value={f.from ?? ''} max={f.to} onChange={(e) => set({ ...f, from: e.target.value || undefined })} /></label>
                <label className="field">Até<input type="date" value={f.to ?? ''} min={f.from} onChange={(e) => set({ ...f, to: e.target.value || undefined })} /></label>
              </div>
            ) : (
              <>
                <div className="checks">{(values[f.field] ?? chosen).map((v) => <label key={v}><input type="checkbox" checked={chosen.includes(v)} onChange={(e) => set({ field: f.field, values: e.target.checked ? [...chosen, v] : chosen.filter((x) => x !== v) })} />{v}</label>)}</div>
                {chosen.length === 0 && <small className="muted">Nada marcado mostra tudo.</small>}
              </>
            )}
          </fieldset>
        );
      })}
      {free.length > 0 && <Select label="Adicionar filtro" value={null} empty="Escolha um campo" options={optionsOf(free)} onChange={(name) => onChange([...value, { field: name }])} />}
    </div>
  );
}

function Builder({ lab, base, chart: c, onChange }: { lab: SqlLab | null; base: Base; chart: Chart; onChange: (c: Chart) => void }) {
  const s = base.subjects.find((x) => x.id === c.subject) ?? base.subjects[0]!;
  const by = s.fields.find((f) => f.name === c.by);
  const set = (part: Partial<Chart>) => onChange({ ...c, ...part });
  return (
    <section className="panel builder" aria-label="Montar gráfico">
      {base.subjects.length > 1 && <Segmented label="Assunto" value={s.id} options={base.subjects.map((x) => ({ value: x.id, label: x.title }))} onChange={(id) => { if (id !== s.id) onChange({ ...startChart(base.subjects.find((x) => x.id === id)!), type: c.type }); }} />}
      <p className="muted">{s.text}</p>
      <Select label="Tipo de gráfico" value={c.type} options={entries(CHART_TYPES)} onChange={(type) => set({ type })} />
      {c.type !== 'number' && <Select label={c.type === 'scatter' ? 'Um ponto por' : 'Dividir por'} value={c.by} options={optionsOf(groupable(s))} onChange={(name) => set({ by: name })} />}
      {c.type !== 'number' && by?.kind === 'date' && <Select<Grain> label="Período" value={c.grain} options={entries(GRAINS)} onChange={(grain) => set({ grain })} />}
      <MeasureInput s={s} label={c.type === 'scatter' ? 'Medida horizontal' : 'Medida'} value={c.measure} onChange={(measure) => set({ measure })} />
      {c.type === 'scatter' && <MeasureInput s={s} label="Medida vertical" value={c.measure2} onChange={(measure2) => set({ measure2 })} />}
      <h3>Filtros</h3>
      <Filters lab={lab} subjects={[s]} fields={groupable(s)} value={c.filters} onChange={(filters) => set({ filters })} />
    </section>
  );
}

/** Gráfico em montagem, guardado ao trocar de tela. */
function useDraft(key: string, start: () => Chart) {
  const [chart, setChart] = useState(() => drafts.get(key) ?? start());
  return [chart, (c: Chart) => { drafts.set(key, c); setChart(c); }] as const;
}

function AddDialog({ base, chart, onClose }: { base: Base; chart: Chart; onClose: () => void }) {
  const { data, saveBoard, notify, go } = useStore();
  const boards = data.boards.filter((b) => b.base === base.id);
  const open = boards.filter((b) => b.charts.length < MAX_CHARTS);
  const [target, setTarget] = useState(open[0]?.id ?? 'novo');
  const [name, setName] = useState(`Painel ${boards.length + 1}`);
  const add = () => {
    const old = boards.find((b) => b.id === target);
    const board = old ?? { id: uid(), base: base.id, title: name.trim(), filters: [], charts: [] };
    saveBoard({ ...board, charts: [...board.charts, { id: uid(), title: '', chart }] });
    onClose();
    notify(`Gráfico adicionado a "${board.title}".`, { label: 'Abrir painel', run: () => go({ page: 'painel', id: board.id }) });
  };
  return (
    <Dialog title="Adicionar ao painel" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); add(); }}>
        <Select label="Painel" value={target} options={[...open.map((b) => ({ value: b.id, label: b.title })), { value: 'novo', label: 'Novo painel' }]} onChange={setTarget} />
        {target === 'novo' && <label className="field">Nome<input maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></label>}
        {open.length < boards.length && <p className="muted">Painéis com {MAX_CHARTS} gráficos estão cheios e não aparecem aqui.</p>}
        <div className="row end"><button type="button" className="btn ghost" onClick={onClose}>Cancelar</button><button className="btn" disabled={target === 'novo' && !name.trim()}>Adicionar</button></div>
      </form>
    </Dialog>
  );
}

export function ChartPage({ id, board: boardId, chart: chartId }: { id: string; board?: string; chart?: string }) {
  const { data, go, saveBoard } = useStore();
  const base = findBase(id)!;
  const lab = useChartLab(base);
  const board = data.boards.find((b) => b.id === boardId);
  const editing = board?.charts.find((x) => x.id === chartId);
  const [chart, setChart] = useDraft(editing ? `painel/${editing.id}` : `livre/${id}`, () => editing?.chart ?? startChart(base.subjects[0]!));
  const [title, setTitle] = useState(editing?.title ?? '');
  const [adding, setAdding] = useState(false);
  const s = base.subjects.find((x) => x.id === chart.subject) ?? base.subjects[0]!;
  const ready = problem(s, chart) === null;
  const auto = ready ? chartTitle(s, chart) : 'Seu gráfico';
  const leave = () => { drafts.delete(`painel/${editing!.id}`); go({ page: 'painel', id: board!.id }); };
  const save = () => { saveBoard({ ...board!, charts: board!.charts.map((x) => (x.id === editing!.id ? { ...x, title: title.trim(), chart } : x)) }); leave(); };
  return (
    <main className="page wide">
      {editing ? <><button className="back" onClick={leave}><ArrowLeft size={18} aria-hidden /> {board!.title}</button><PageHead title="Editar gráfico" /></> : <ChartHead base={base} page="graficos" />}
      <div className="lab build">
        <Builder lab={lab} base={base} chart={chart} onChange={setChart} />
        <div className="lab-main">
          <section className="panel chart-card" aria-label="Gráfico">
            {editing && <label className="field">Título<input maxLength={80} placeholder={auto} value={title} onChange={(e) => setTitle(e.target.value)} /></label>}
            <h2>{title.trim() || auto}</h2>
            <ChartPanel lab={lab} base={base} chart={chart} notes />
          </section>
          <div className="row wrap">
            {editing ? <><button className="btn" disabled={!ready} onClick={save}>Salvar no painel</button><button className="btn ghost" onClick={leave}>Cancelar</button></>
              : <button className="btn" disabled={!ready} onClick={() => setAdding(true)}><Plus size={18} aria-hidden /> Adicionar ao painel</button>}
          </div>
        </div>
      </div>
      {adding && <AddDialog base={base} chart={chart} onClose={() => setAdding(false)} />}
    </main>
  );
}

function BoardView({ board }: { board: Board }) {
  const { go, saveBoard, removeBoard, notify } = useStore();
  const base = findBase(board.base)!;
  const lab = useChartLab(base);
  const [deleting, setDeleting] = useState(false);
  const subjects = base.subjects.filter((s) => board.charts.some((x) => x.chart.subject === s.id));
  const fields = sharedFields(subjects);
  const titleOf = (x: Board['charts'][number]) => { const s = base.subjects.find((y) => y.id === x.chart.subject); return x.title || (s && !problem(s, x.chart) ? chartTitle(s, x.chart) : 'Gráfico'); };
  const move = (i: number, by: number) => { const charts = [...board.charts]; const [x] = charts.splice(i, 1); charts.splice(i + by, 0, x!); saveBoard({ ...board, charts }); };
  const remove = (i: number) => {
    const gone = board.charts[i]!;
    saveBoard({ ...board, charts: board.charts.filter((x) => x !== gone) });
    notify(`"${titleOf(gone)}" saiu do painel.`, { label: 'Desfazer', run: () => {
      const now = useStore.getState().data.boards.find((b) => b.id === board.id);
      if (now && now.charts.length < MAX_CHARTS) saveBoard({ ...now, charts: [...now.charts.slice(0, i), gone, ...now.charts.slice(i)] });
    } });
  };
  // Filtro de campo que deixou de ser comum fica guardado, mas só age onde o campo existe.
  const filters = board.filters.filter(active);
  return (
    <main className="page wide">
      <button className="back" onClick={() => go({ page: 'paineis', id: base.id })}><ArrowLeft size={18} aria-hidden /> Painéis de {base.title}</button>
      <header className="page-head board-head">
        <label className="field">Título do painel<input maxLength={60} value={board.title} onChange={(e) => saveBoard({ ...board, title: e.target.value })} onBlur={() => { if (!board.title.trim()) saveBoard({ ...board, title: 'Painel' }); }} /></label>
        <div className="row">
          <button className="btn" disabled={board.charts.length >= MAX_CHARTS} onClick={() => go({ page: 'graficos', id: base.id })}><Plus size={18} aria-hidden /> Montar gráfico</button>
          <button className="btn ghost" onClick={() => setDeleting(true)}><Trash2 size={17} aria-hidden /> Excluir painel</button>
        </div>
      </header>
      {board.charts.length === 0 ? <p className="muted">Este painel está vazio. Monte um gráfico e use "Adicionar ao painel".</p> : (
        <section className="panel board-filters" aria-label="Filtro do painel">
          <h2>Filtro do painel</h2>
          {fields.length > 0 || board.filters.length > 0 ? <Filters lab={lab} subjects={subjects} fields={fields} value={board.filters} onChange={(f) => saveBoard({ ...board, filters: f })} />
            : <p className="muted">Os gráficos deste painel não têm um campo em comum para filtrar.</p>}
        </section>
      )}
      <ul className="board">{board.charts.map((x, i) => {
        const s = base.subjects.find((y) => y.id === x.chart.subject);
        const extra = s ? fitting(s, filters) : [];
        const name = titleOf(x);
        return (
          <li key={x.id} className="panel chart-card">
            <div className="row between"><h2>{name}</h2>
              <div className="row tight">
                <button className="icon-btn" aria-label={`Mover ${name} para antes`} title="Mover para antes" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={18} /></button>
                <button className="icon-btn" aria-label={`Mover ${name} para depois`} title="Mover para depois" disabled={i === board.charts.length - 1} onClick={() => move(i, 1)}><ArrowDown size={18} /></button>
                <button className="icon-btn" aria-label={`Editar ${name}`} title="Editar" onClick={() => go({ page: 'graficos', id: base.id, board: board.id, chart: x.id })}><Pencil size={18} /></button>
                <button className="icon-btn" aria-label={`Remover ${name}`} title="Remover" onClick={() => remove(i)}><Trash2 size={18} /></button>
              </div>
            </div>
            <ChartPanel lab={lab} base={base} chart={x.chart} title={name} extra={extra} height={240} />
            {extra.length < filters.length && <small className="muted">O filtro do painel não se aplica a este gráfico, porque ele não tem o campo.</small>}
          </li>
        );
      })}</ul>
      {deleting && <Confirm title="Excluir o painel?" text={`"${board.title}" e os gráficos dele serão apagados. As bases não mudam.`} action="Excluir" onYes={() => { removeBoard(board.id); go({ page: 'paineis', id: base.id }); }} onNo={() => setDeleting(false)} />}
    </main>
  );
}

export function BoardPage({ id }: { id: string }) {
  const board = useStore((s) => s.data.boards.find((b) => b.id === id));
  return board ? <BoardView board={board} /> : null;
}

export function ChartChallengePage({ id }: { id: string }) {
  const { data, go, finish } = useStore();
  const { base, challenge: c, next } = findChartChallenge(id)!;
  const lab = useChartLab(base);
  const [chart, setChart] = useDraft(`desafio/${id}`, () => startChart(base.subjects.find((s) => s.id === c.subject)!));
  const options = useMemo(() => shuffle(c.options), [c]);
  const [picked, setPicked] = useState<string | null>(null);
  const [checked, setChecked] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [hint, setHint] = useState(false);
  const verdict = useRef<HTMLElement>(null);
  useEffect(() => { if (checked) verdict.current?.scrollIntoView({ block: 'nearest' }); }, [checked]);
  const level = LEVELS[c.level - 1]!;
  const s = base.subjects.find((x) => x.id === chart.subject)!;
  const answer = options.find((o) => o.text === checked);
  const check = () => {
    const ok = options.find((o) => o.text === picked)!.correct === true;
    if (data.settings.sound) play(ok ? 'right' : 'wrong');
    setChecked(picked);
    if (ok) setOutcome(finish({ kind: 'solve', id, xp: level.xp }));
  };
  return (
    <main className="page wide">
      <button className="back" onClick={() => go({ page: 'desafios-graficos', id: base.id })}><ArrowLeft size={18} aria-hidden /> Desafios de {base.title}</button>
      <PageHead title={c.title} sub={`${level.title} · ${data.solved[id]?.at ? 'resolvido' : `${level.xp} XP`}`} />
      <section className="panel ask">
        <RichText text={c.ask} />
        <p className="muted">Explore com o gráfico abaixo e depois escolha a conclusão.</p>
        {hint ? <div className="notice"><RichText text={c.hint} /></div> : <div><button className="btn ghost small" onClick={() => setHint(true)}><Lightbulb size={17} aria-hidden /> Ver dica</button></div>}
      </section>
      <div className="lab build">
        <Builder lab={lab} base={base} chart={chart} onChange={setChart} />
        <div className="lab-main">
          <section className="panel chart-card" aria-label="Gráfico">
            <h2>{problem(s, chart) ? 'Seu gráfico' : chartTitle(s, chart)}</h2>
            <ChartPanel lab={lab} base={base} chart={chart} notes />
          </section>
          <section className="panel conclusion"><h2>Sua conclusão</h2>
            <div className="options" role="radiogroup" aria-label="Sua conclusão">{options.map((o) => (
              <label key={o.text} className="pick"><input type="radio" name="conclusao" checked={picked === o.text} disabled={outcome !== null} onChange={() => { setPicked(o.text); setChecked(null); }} />{o.text}</label>
            ))}</div>
            {!outcome && <div><button className="btn" disabled={!picked || picked === checked} onClick={check}><Check size={18} aria-hidden /> Conferir</button></div>}
          </section>
          {answer && (
            <section ref={verdict} className={`verdict ${outcome ? 'ok' : 'bad'}`} role="status">
              <span className="badge">{outcome ? <Check aria-hidden /> : <X aria-hidden />}</span>
              <div>
                <strong>{outcome ? `Certo!${outcome.xp > 0 ? ` +${outcome.xp} XP` : ''}` : 'Ainda não.'}</strong>
                <RichText text={answer.why} />
                {!outcome && <p>Explore de novo e escolha outra conclusão.</p>}
                {outcome?.xp === 0 && <p>Você já tinha resolvido este desafio. O dia conta como ativo.</p>}
                {outcome && outcome.achievements.length > 0 && <p>Nova conquista! Veja no seu perfil.</p>}
              </div>
              {outcome && <button className="btn good" onClick={() => go(next ? { page: 'desafio-grafico', id: next.id } : { page: 'desafios-graficos', id: base.id })}>{next ? 'Próximo desafio' : 'Ver desafios'}</button>}
            </section>
          )}
          {outcome && <section className="panel chart-card evidence" aria-label="Gráfico que sustenta a conclusão"><h2>{c.chart.title}</h2><ChartPanel lab={lab} base={base} chart={challengeChart(c)} title={c.chart.title} /></section>}
        </div>
      </div>
    </main>
  );
}

/** Desafio dentro de uma simulação: não mexe nos treinos. */
export function ChartTask({ id, guided, work, onWork, onDone }: TaskProps) {
  const { base, challenge: c } = findChartChallenge(id)!;
  const lab = useChartLab(base, 'entrevistas');
  const [chart, setChart] = useState(() => startChart(base.subjects.find((s) => s.id === c.subject)!));
  const options = useMemo(() => shuffle(c.options), [c]);
  const picked = options.find((o) => o.text === work[0]?.text);
  const [checked, setChecked] = useState<string | null>(null);
  const answer = options.find((o) => o.text === checked);
  const s = base.subjects.find((x) => x.id === chart.subject)!;
  return (
    <>
      <section className="panel ask"><RichText text={c.ask} /><p className="muted">Explore com o gráfico abaixo e depois escolha a conclusão.</p>{guided && <Hints hints={[c.hint]} />}</section>
      <div className="lab build">
        <Builder lab={lab} base={base} chart={chart} onChange={setChart} />
        <div className="lab-main">
          <section className="panel chart-card" aria-label="Gráfico"><h2>{problem(s, chart) ? 'Seu gráfico' : chartTitle(s, chart)}</h2><ChartPanel lab={lab} base={base} chart={chart} notes /></section>
          <section className="panel conclusion"><h2>Sua conclusão</h2>
            <div className="options" role="radiogroup" aria-label="Sua conclusão">{options.map((o) => (
              <label key={o.text} className="pick"><input type="radio" name="conclusao" checked={picked === o} disabled={answer?.correct === true} onChange={() => { onWork([{ kind: 'text', text: o.text }]); setChecked(null); }} />{o.text}</label>
            ))}</div>
            <div className="row wrap"><TaskActions guided={guided} busy={false} solved={answer?.correct === true} onCheck={picked && picked !== answer ? () => { if (guided) setChecked(picked.text); else onDone(picked.correct === true); } : undefined} onSkip={() => onDone(false)} /></div>
          </section>
          {answer && <TaskVerdict key={answer.text} ok={answer.correct === true} text={answer.why} onNext={() => onDone(true)} />}
        </div>
      </div>
    </>
  );
}
