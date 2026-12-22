import { ArrowLeft, Check, Lightbulb, Play, RotateCcw, Save, Square, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { findBase, findSqlChallenge } from '../content';
import { COLUMN_TYPES, type Base, type Cell } from '../domain/bases';
import { explainError, LEVELS, type SqlResult } from '../domain/sql';
import type { CheckResult, RunResult } from '../sql/engine';
import { Interrupted, SqlLab, TIMEOUT_MS } from '../sql/lab';
import { uid, useStore } from '../store';
import { rememberQuery, removeQuery, saveQuery, seeSolution, type Outcome } from '../store/progress';
import { CodeBlock, Confirm, Dialog, PageHead, RichText, Segmented } from '../ui/bits';
import { play } from '../ui/sound';
import { SqlHead } from './SqlChallenges';
import { SqlEditor, type EditorHandle } from './SqlEditor';
import { useStudyTime } from './useStudyTime';

/** Texto não salvo de cada editor, enquanto o programa estiver aberto. */
const drafts = new Map<string, string>();

type Shown =
  | { kind: 'result'; value: RunResult }
  | { kind: 'error'; text: string; original: string }
  | { kind: 'stopped'; text: string };

const LOST = 'O texto da consulta continua no editor, mas a cópia de treino voltou ao estado original.';

/** Editor ligado à cópia de treino da base. */
function useLab(base: Base, draft: string) {
  const { update } = useStore.getState();
  const editor = useRef<EditorHandle>(null);
  const lab = useRef<SqlLab | null>(null);
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState<Shown | null>(null);
  useStudyTime('treino-sql');
  useEffect(() => {
    const l = new SqlLab(base);
    lab.current = l;
    return () => l.close();
  }, [base]);

  const work = async <T extends RunResult>(job: (l: SqlLab, sql: string) => Promise<T>): Promise<T | null> => {
    const sql = editor.current!.text();
    if (busy || !sql.trim()) return null;
    const l = lab.current!;
    setBusy(true);
    update((d) => rememberQuery(d, base.id, sql, new Date()));
    try {
      const value = await job(l, sql);
      if (l === lab.current) setShown({ kind: 'result', value });
      return value;
    } catch (e) {
      if (l !== lab.current) return null;
      const original = e instanceof Error ? e.message : String(e);
      if (e instanceof Interrupted) setShown({ kind: 'stopped', text: e.reason === 'cancel' ? `Consulta cancelada. ${LOST}` : `A consulta passou de ${TIMEOUT_MS / 1000} segundos e foi interrompida. Uma consulta recursiva sem condição de parada ou uma junção sem \`ON\` costuma ser a causa. ${LOST}` });
      else setShown({ kind: 'error', text: explainError(original, sql, base.tables), original });
      return null;
    } finally {
      if (l === lab.current) setBusy(false);
    }
  };
  const reset = async () => {
    setBusy(true);
    try { await lab.current!.reset(); setShown(null); useStore.getState().notify('Base restaurada.'); } catch { setShown({ kind: 'stopped', text: LOST }); } finally { setBusy(false); }
  };
  return { editor, draft, busy, shown, work, run: () => work((l, sql) => l.run(sql)), reset, cancel: () => lab.current!.cancel() };
}
type Lab = ReturnType<typeof useLab>;

const show = (v: Cell) => (v === null ? 'NULL' : typeof v === 'number' ? String(Number(v.toPrecision(12))) : v);

function ResultTable({ result }: { result: SqlResult }) {
  return (
    <div className="scroll-x result-table" tabIndex={0} role="group" aria-label="Resultado da consulta">
      <table className="sample">
        <thead><tr>{result.columns.map((c, i) => <th key={i} scope="col" className={typeof result.rows[0]?.[i] === 'number' ? 'num' : undefined}>{c}</th>)}</tr></thead>
        <tbody>{result.rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j} className={v === null ? 'none' : typeof v === 'number' ? 'num' : undefined}>{show(v)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

const count = (n: number, one: string, many: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? one : many}`;
function summary({ result, commands, changed, ms }: RunResult): string {
  if (commands === 0) return 'Não há comando para executar.';
  const time = `${Math.max(1, Math.round(ms)).toLocaleString('pt-BR')} ms`;
  return [
    result && (result.total > result.rows.length ? `Primeiras ${result.rows.length} de ${count(result.total, 'linha', 'linhas')}` : count(result.total, 'linha', 'linhas')),
    changed > 0 && `${count(changed, 'linha alterada', 'linhas alteradas')} na cópia de treino`,
    !result && changed === 0 && 'Comando executado',
    commands > 1 && `${commands} comandos${result ? ', com o último resultado abaixo' : ''}`,
    time,
  ].filter(Boolean).join(' · ');
}

function Output({ shown, busy }: { shown: Shown | null; busy: boolean }) {
  return (
    <section className="output" aria-label="Resultado">
      <div role="status">
        {busy ? <p className="muted">Executando…</p>
          : shown?.kind === 'result' ? <p className="muted">{summary(shown.value)}</p>
            : shown?.kind === 'stopped' ? <div className="notice"><RichText text={shown.text} /></div>
              : shown?.kind === 'error' ? <div className="notice bad"><RichText text={shown.text} /><p className="original">Mensagem original: <code>{shown.original}</code></p></div>
                : <p className="muted">O resultado aparece aqui.</p>}
      </div>
      {!busy && shown?.kind === 'result' && shown.value.result && <ResultTable result={shown.value.result} />}
    </section>
  );
}

function Workbench({ base, lab, draftKey, actions, primary }: { base: Base; lab: Lab; draftKey: string; actions?: ReactNode; primary?: ReactNode }) {
  return (
    <>
      <SqlEditor ref={lab.editor} tables={base.tables} initial={lab.draft} onRun={lab.run} onChange={(text) => drafts.set(draftKey, text)} />
      <div className="row wrap">
        {lab.busy ? <button className="btn danger" onClick={lab.cancel}><Square size={16} aria-hidden /> Cancelar</button>
          : <button className={primary ? 'btn ghost' : 'btn'} onClick={lab.run}><Play size={17} aria-hidden /> Executar</button>}
        {primary}
        {actions}
        <button className="btn ghost" disabled={lab.busy} onClick={lab.reset}><RotateCcw size={17} aria-hidden /> Restaurar base</button>
      </div>
    </>
  );
}

/** Dicionário resumido ao lado do editor. Clicar em um nome o escreve na consulta. */
function Tables({ base, editor }: { base: Base; editor: RefObject<EditorHandle | null> }) {
  const go = useStore((s) => s.go);
  const insert = (name: string) => editor.current!.insert(name);
  return (
    <div className="side-tables">
      {base.tables.map((t) => (
        <details key={t.name}>
          <summary><code>{t.name}</code></summary>
          <p className="muted">{t.row}</p>
          <button className="linkish" onClick={() => insert(t.name)}>Escrever {t.name}</button>
          <ul>{t.columns.map((c) => <li key={c.name}><button title={c.text} aria-label={`Escrever ${c.name}`} onClick={() => insert(c.name)}><code>{c.name}</code></button><small>{COLUMN_TYPES[c.type]}{c.ref ? `, liga com ${c.ref}` : ''}</small></li>)}</ul>
        </details>
      ))}
      <button className="linkish" onClick={() => go({ page: 'base', id: base.id })}>Dicionário completo</button>
    </div>
  );
}

function Dialect() {
  return (
    <details className="dialect">
      <summary>Este ambiente usa SQLite</summary>
      <RichText text={"O essencial do SQL é igual nos outros bancos. O que mais muda:\n\n- Datas são textos no formato ano-mês-dia. Use `strftime`, `date` e `julianday` no lugar de `DATE_TRUNC`, `EXTRACT` ou `DATEDIFF`.\n- Inteiro dividido por inteiro descarta as casas decimais. Multiplique por `1.0` antes.\n- Limite as linhas com `LIMIT`, e não com `TOP`.\n- Colunas aceitam valores de outro tipo, o que muitos bancos recusam."} />
    </details>
  );
}

const when = (at: string) => new Date(at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

export function SqlPage({ id }: { id: string }) {
  const { data, update, notify } = useStore();
  const base = findBase(id)!;
  const key = `livre/${id}`;
  const lab = useLab(base, drafts.get(key) ?? '');
  const [tab, setTab] = useState<'tables' | 'saved' | 'recent'>('tables');
  const [naming, setNaming] = useState<string | null>(null);
  const [name, setName] = useState('');
  const { recent, saved } = data.queries[id] ?? { recent: [], saved: [] };
  const load = (sql: string) => lab.editor.current!.replace(sql);
  const exists = saved.some((s) => s.name === name.trim());
  const remove = (q: (typeof saved)[number]) => {
    update((d) => removeQuery(d, id, q.id));
    notify(`"${q.name}" excluída.`, { label: 'Desfazer', run: () => update((d) => saveQuery(d, id, q, new Date(q.at))) });
  };
  return (
    <main className="page wide">
      <SqlHead base={base} page="sql" />
      <div className="lab">
        <div className="lab-main">
          <Workbench base={base} lab={lab} draftKey={key}
            actions={<button className="btn ghost" onClick={() => { const text = lab.editor.current!.text().trim(); if (text) { setName(''); setNaming(text); } else notify('Escreva uma consulta antes de salvar.'); }}><Save size={17} aria-hidden /> Salvar consulta</button>} />
          <Output shown={lab.shown} busy={lab.busy} />
        </div>
        <aside className="panel" aria-label="Apoio">
          <Segmented label="Apoio" value={tab} options={[{ value: 'tables', label: 'Tabelas' }, { value: 'saved', label: 'Salvas' }, { value: 'recent', label: 'Últimas' }]} onChange={setTab} />
          {tab === 'tables' && <><Tables base={base} editor={lab.editor} /><Dialect /></>}
          {tab === 'saved' && (saved.length === 0 ? <p className="muted">Salve uma consulta com nome para usar de novo.</p> : (
            <ul className="queries">{saved.map((q) => <li key={q.id}><button onClick={() => load(q.sql)}><b>{q.name}</b><code>{q.sql}</code></button><button className="icon-btn" aria-label={`Excluir ${q.name}`} title="Excluir" onClick={() => remove(q)}><Trash2 size={18} /></button></li>)}</ul>
          ))}
          {tab === 'recent' && (recent.length === 0 ? <p className="muted">As últimas 50 consultas desta base ficam aqui.</p> : (
            <ul className="queries">{recent.map((q) => <li key={q.at + q.sql}><button onClick={() => load(q.sql)}><small>{when(q.at)}</small><code>{q.sql}</code></button></li>)}</ul>
          ))}
        </aside>
      </div>
      {naming !== null && (
        <Dialog title="Salvar consulta" onClose={() => setNaming(null)}>
          <form onSubmit={(e) => { e.preventDefault(); update((d) => saveQuery(d, id, { id: uid(), name: name.trim(), sql: naming }, new Date())); setNaming(null); setTab('saved'); }}>
            <label className="field">Nome<input autoFocus maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></label>
            {exists && <p className="muted" role="status">Já existe uma consulta com este nome. Ela será substituída.</p>}
            <div className="row end"><button type="button" className="btn ghost" onClick={() => setNaming(null)}>Cancelar</button><button className="btn" disabled={!name.trim()}>{exists ? 'Substituir' : 'Salvar'}</button></div>
          </form>
        </Dialog>
      )}
    </main>
  );
}

export function SqlChallengePage({ id }: { id: string }) {
  const { data, go, update, finish } = useStore();
  const { base, challenge: c, next } = findSqlChallenge(id)!;
  const key = `desafio/${id}`;
  const lab = useLab(base, drafts.get(key) ?? '');
  const [hints, setHints] = useState(0);
  const [asking, setAsking] = useState(false);
  const [solution, setSolution] = useState(false);
  const [verdict, setVerdict] = useState<{ difference: string | null; outcome?: Outcome } | null>(null);
  const verdictRef = useRef<HTMLElement>(null);
  useEffect(() => { if (verdict) verdictRef.current?.scrollIntoView({ block: 'nearest' }); }, [verdict]);
  const state = data.solved[id];
  const level = LEVELS[c.level - 1]!;

  const check = async () => {
    setVerdict(null);
    const got: CheckResult | null = await lab.work((l, sql) => l.check(c, sql));
    if (!got) return;
    const ok = got.difference === null;
    if (data.settings.sound) play(ok ? 'right' : 'wrong');
    setVerdict({ difference: got.difference, outcome: ok ? finish({ kind: 'solve', id, xp: level.xp }) : undefined });
  };
  const run = () => { setVerdict(null); return lab.run(); };
  const reveal = () => { update((d) => seeSolution(d, id)); setAsking(false); setSolution(true); };

  return (
    <main className="page wide">
      <button className="back" onClick={() => go({ page: 'desafios-sql', id: base.id })}><ArrowLeft size={18} aria-hidden /> Desafios de {base.title}</button>
      <PageHead title={c.title} sub={`${level.title} · ${state?.at ? (state.seen ? 'praticado' : 'resolvido') : state ? 'solução vista, sem XP' : `${level.xp} XP`}`} />
      <div className="lab">
        <div className="lab-main">
          <section className="panel ask">
            <RichText text={c.ask} />
            <p className="muted">Colunas do resultado, nesta ordem: {c.columns.map((x, i) => <span key={x}>{i > 0 && ', '}<code>{x}</code></span>)}. Os nomes podem ser outros.</p>
          </section>
          <Workbench base={base} lab={{ ...lab, run }} draftKey={key} primary={<button className="btn" disabled={lab.busy} onClick={check}><Check size={18} aria-hidden /> Conferir</button>} />
          {verdict && (
            <section ref={verdictRef} className={`verdict ${verdict.outcome ? 'ok' : 'bad'}`} role="status">
              <span className="badge">{verdict.outcome ? <Check aria-hidden /> : <X aria-hidden />}</span>
              <div>
                <strong>{verdict.outcome ? `Certo!${verdict.outcome.xp > 0 ? ` +${verdict.outcome.xp} XP` : ''}` : 'Ainda não.'}</strong>
                <RichText text={verdict.difference ?? c.why} />
                {verdict.outcome && verdict.outcome.xp === 0 && <p>{state?.seen ? 'Como a solução foi vista antes, este desafio não dá XP. O dia conta como ativo.' : 'Você já tinha resolvido este desafio. O dia conta como ativo.'}</p>}
                {verdict.outcome && verdict.outcome.achievements.length > 0 && <p>Nova conquista! Veja no seu perfil.</p>}
              </div>
              {verdict.outcome && <button className="btn good" onClick={() => go(next ? { page: 'desafio-sql', id: next.id } : { page: 'desafios-sql', id: base.id })}>{next ? 'Próximo desafio' : 'Ver desafios'}</button>}
            </section>
          )}
          <Output shown={lab.shown} busy={lab.busy} />
        </div>
        <aside className="panel" aria-label="Apoio">
          <h2>Ajuda</h2>
          {hints > 0 && <ol className="hints">{c.hints.slice(0, hints).map((h) => <li key={h}><RichText text={h} /></li>)}</ol>}
          {hints < c.hints.length && <button className="btn ghost small" onClick={() => setHints(hints + 1)}><Lightbulb size={17} aria-hidden /> Ver dica {hints + 1} de {c.hints.length}</button>}
          {!solution && <button className="btn ghost small" onClick={() => (state ? setSolution(true) : setAsking(true))}>Ver solução</button>}
          {solution && <div className="solution"><h3>Uma solução possível</h3><CodeBlock code={c.solution} /><RichText text={c.why} /></div>}
          <h2>Tabelas</h2>
          <Tables base={base} editor={lab.editor} />
          <Dialect />
        </aside>
      </div>
      {asking && <Confirm title="Ver a solução?" text="Você ainda pode fazer o desafio, mas ele não dará XP e ficará marcado como praticado." action="Mostrar" onYes={reveal} onNo={() => setAsking(false)} />}
    </main>
  );
}
