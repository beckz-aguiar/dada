import { ArrowDown, ArrowLeft, ArrowUp, Check, Code2, ListRestart, Pencil, Play, RotateCcw, Square, StickyNote, Trash2, Undo2 } from 'lucide-react';
import { memo, useCallback, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { findBase } from '../content';
import type { Base } from '../domain/bases';
import { insertCell, moveCell, type Notebook, type NotebookCell } from '../domain/notebook';
import { explainPython, figureText, LIBRARIES, tableSummary, type CellFigure, type CellTable } from '../domain/python';
import type { PythonChallenge, Report } from '../domain/python-challenge';
import { TIMEOUT_MS, type StopReason } from '../python/lab';
import { uid, useStore } from '../store';
import { PageHead, RichText } from '../ui/bits';
import { RemoveNotebook } from './Notebooks';
import { PythonEditor, type CellHandle } from './PythonEditor';
import { SideTables } from './SideTables';
import { useRunner, type Shown } from './useRunner';
import { useStudyTime } from './useStudyTime';

function TableView({ table }: { table: CellTable }) {
  const summary = tableSummary(table);
  return (
    <figure className="cell-table">
      <div className="tables result-table" tabIndex={0} role="group" aria-label={`Tabela: ${summary}`}>
        <table>
          <thead><tr>{table.index.map((n, i) => <th key={`i${i}`} scope="col">{n || <span className="sr">índice</span>}</th>)}{table.columns.map((c, i) => <th key={i} scope="col" className={table.numeric[i] ? 'num' : undefined}>{c}</th>)}</tr></thead>
          <tbody>{table.rows.map((r, i) => <tr key={i}>{r.head.map((h, j) => <th key={`i${j}`} scope="row">{h}</th>)}{r.cells.map((c, j) => <td key={j} className={r.empty[j] ? 'none' : table.numeric[j] ? 'num' : undefined}>{c}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <figcaption className="muted">{summary}</figcaption>
    </figure>
  );
}

const source = (f: CellFigure) => (f.format === 'png' ? `data:image/png;base64,${f.image}` : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(f.image)}`);

export const STOPPED = {
  cancel: 'Você interrompeu a execução.',
  timeout: `A célula passou de ${TIMEOUT_MS / 1000} segundos e foi interrompida. Um laço que nunca termina costuma ser a causa: confira a condição do \`while\`.`,
  crash: 'O Python parou de responder, quase sempre por falta de memória. Trabalhe com menos linhas ou colunas.',
};

function CellOutput({ shown, files, above, onRunAbove }: { shown: Shown; files: string[]; above: boolean; onRunAbove: () => void }) {
  const { result: r, state } = shown;
  if (state === 'queued') return <p className="muted">Na fila</p>;
  if (state === 'running') return <p className="muted">{shown.number ? 'Executando…' : 'Esta célula roda assim que o Python estiver pronto.'}</p>;
  return (
    <div className="cell-out">
      {shown.old && state === 'done' && <p className="muted">Resultado de antes do reinício. As variáveis não existem mais.</p>}
      {state === 'stopped' && (
        <div className="notice"><RichText text={`${STOPPED[shown.reason!]} O que você escreveu continua aqui, mas as variáveis se perderam.`} />
          {above && <div><button className="btn ghost small" onClick={onRunAbove}><ListRestart size={17} aria-hidden /> Executar as células anteriores</button></div>}
        </div>
      )}
      {r?.parts.map((p, i) => (p.kind === 'text' ? <pre key={i} tabIndex={0} aria-label="Texto da célula">{p.text}</pre> : p.kind === 'table' ? <TableView key={i} table={p} /> : <img key={i} src={source(p)} alt={figureText(p)} />))}
      {r && r.cut > 0 && <p className="muted">O texto era muito longo. Os últimos {r.cut.toLocaleString('pt-BR')} caracteres foram cortados.</p>}
      {r && r.dropped > 0 && <p className="muted">Uma célula mostra até 30 tabelas e gráficos. {r.dropped === 1 ? '1 ficou' : `${r.dropped} ficaram`} de fora.</p>}
      {r?.error && (
        <div className="notice bad">
          {(r.error.line || r.error.other) && <strong>{[r.error.line && `Erro na linha ${r.error.line}`, r.error.other && `${r.error.line ? 'dentro' : 'Erro dentro'} da função criada na execução ${r.error.other.number}, linha ${r.error.other.line}`].filter(Boolean).join(', ')}</strong>}
          <RichText text={explainPython(r.error, files)} />
          <p className="original">Mensagem original: <code>{r.error.type}{r.error.message && `: ${r.error.message}`}</code></p>
        </div>
      )}
    </div>
  );
}

/** Texto com títulos: uma linha que começa com # vira título. */
function Note({ text }: { text: string }) {
  if (!text.trim()) return <p className="muted">Anotação vazia</p>;
  const blocks = text.trim().split(/^(#{1,3} .+)$/m).filter((b) => b.trim());
  return <div className="note">{blocks.map((b, i) => (/^#{1,3} /.test(b) ? <h2 key={i}>{b.replace(/^#+ /, '')}</h2> : <RichText key={i} text={b} />))}</div>;
}

function TextCell({ ref, cell, label, onChange }: { ref: (h: CellHandle | null) => void; cell: NotebookCell; label: string; onChange: (text: string) => void }) {
  const [editing, setEditing] = useState(!cell.text);
  const area = useRef<HTMLTextAreaElement>(null);
  const edit = useRef<HTMLButtonElement>(null);
  const handle = useCallback((el: HTMLDivElement | null) => ref(el && {
    focus: () => (area.current ?? edit.current)?.focus(),
    insert: (text) => { const a = area.current; if (a) { a.setRangeText(text, a.selectionStart, a.selectionEnd, 'end'); onChange(a.value); a.focus(); } },
  }), []); // eslint-disable-line
  /** Ao trocar entre ler e escrever, o foco acompanha. */
  const follow = useRef(false);
  useLayoutEffect(() => { if (follow.current) (area.current ?? edit.current)?.focus(); follow.current = false; }, [editing]);
  const toggle = (on: boolean) => { follow.current = true; setEditing(on); };
  return (
    <div ref={handle} className="text-cell">
      {editing ? (
        <>
          <textarea ref={area} aria-label={label} rows={Math.max(3, cell.text.split('\n').length + 1)} value={cell.text} placeholder="Escreva o que descobriu ou o que vai investigar" onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if ((e.ctrlKey || e.shiftKey) && e.key === 'Enter') { e.preventDefault(); toggle(false); } }} />
          <p className="muted">Comece a linha com # para um título e com - para uma lista. Use **negrito** e `código`.</p>
          <div><button className="btn ghost small" onClick={() => toggle(false)}><Check size={17} aria-hidden /> Concluir texto</button></div>
        </>
      ) : (
        <><Note text={cell.text} /><button ref={edit} className="btn ghost small" aria-label={`Editar ${label.toLowerCase()}`} onClick={() => toggle(true)}><Pencil size={16} aria-hidden /> Editar</button></>
      )}
    </div>
  );
}

interface Actions {
  run: (id: string, next: boolean) => void;
  stop: () => void;
  change: (id: string, text: string) => void;
  move: (id: string, by: -1 | 1) => void;
  remove: (id: string) => void;
  add: (kind: NotebookCell['kind'], after: string) => void;
  runAbove: (id: string) => void;
  seen: (id: string) => void;
  handle: (id: string, h: CellHandle | null) => void;
}

const CellView = memo(function CellView({ cell, n, total, shown, files, above, act }: { cell: NotebookCell; n: number; total: number; shown?: Shown; files: string[]; above: boolean; act: Actions }) {
  const { id } = cell;
  const isCode = cell.kind === 'code';
  const handle = useCallback((h: CellHandle | null) => act.handle(id, h), [act, id]);
  const active = shown?.state === 'running' || shown?.state === 'queued';
  const mark = shown?.state === 'running' ? '…' : shown?.number && !shown.old ? shown.number : ' ';
  return (
    <li id={`celula-${id}`} className="cell" aria-label={`Célula ${n}, ${isCode ? 'código' : 'texto'}`} data-state={shown?.state}>
      <div className="cell-bar">
        {isCode && (active
          ? <button className="btn small danger" aria-label={`Parar célula ${n}`} onClick={act.stop}><Square size={15} aria-hidden /> Parar</button>
          : <button className="btn small ghost" aria-label={`Executar célula ${n}`} onClick={() => act.run(id, false)}><Play size={15} aria-hidden /> Executar</button>)}
        {isCode && <span className="order" title="Ordem de execução"><span className="sr">{typeof mark === 'number' ? 'Execução ' : 'Ainda não executada'}</span><span aria-hidden={typeof mark !== 'number'}>[{mark}]</span></span>}
        <span className="cell-tools">
          <button className="icon-btn" aria-label={`Novo código abaixo da célula ${n}`} title="Novo código abaixo" onClick={() => act.add('code', id)}><Code2 size={18} /></button>
          <button className="icon-btn" aria-label={`Novo texto abaixo da célula ${n}`} title="Novo texto abaixo" onClick={() => act.add('text', id)}><StickyNote size={18} /></button>
          <button className="icon-btn" data-move="-1" disabled={n === 1} aria-label={`Subir célula ${n}`} title="Subir" onClick={() => act.move(id, -1)}><ArrowUp size={18} /></button>
          <button className="icon-btn" data-move="1" disabled={n === total} aria-label={`Descer célula ${n}`} title="Descer" onClick={() => act.move(id, 1)}><ArrowDown size={18} /></button>
          <button className="icon-btn" aria-label={`Remover célula ${n}`} title="Remover" onClick={() => act.remove(id)}><Trash2 size={18} /></button>
        </span>
      </div>
      {isCode
        ? <PythonEditor ref={handle} label={`Código da célula ${n}`} initial={cell.text} onRun={(next) => act.run(id, next)} onChange={(t) => act.change(id, t)} onFocus={() => act.seen(id)} />
        : <TextCell ref={handle} cell={cell} label={`Texto da célula ${n}`} onChange={(t) => act.change(id, t)} />}
      {isCode && shown && <CellOutput shown={shown} files={files} above={above} onRunAbove={() => act.runAbove(id)} />}
    </li>
  );
});

function About({ versions }: { versions: ReturnType<typeof useRunner>['versions'] }) {
  return (
    <details className="dialect">
      <summary>Sobre este Python</summary>
      {versions ? <RichText text={`Python ${versions.python}, com pandas ${versions.pandas}, numpy ${versions.numpy} e matplotlib ${versions.matplotlib}.`} /> : <p className="muted">As versões aparecem quando o Python estiver pronto.</p>}
      <RichText text={`Em outras versões, o resultado e as mensagens podem mudar um pouco.\n\n- Estão disponíveis ${LIBRARIES.map((l) => `\`${l}\``).join(', ')} e o que já vem com o Python. Não dá para instalar outras.\n- O código não acessa a internet nem os arquivos do seu computador.\n- Alterar um CSV vale até reiniciar. Depois, ele volta ao original.\n- Cada célula pode rodar por até ${TIMEOUT_MS / 1000} segundos.`} />
    </details>
  );
}

interface Removed { cell: NotebookCell; at: number }

type Change = (fn: (cells: NotebookCell[]) => NotebookCell[]) => void;
interface Checking {
  challenge: PythonChallenge;
  label?: string;
  /** Chamado ao executar ou conferir: o resultado anterior deixou de valer. */
  onStart: () => void;
  onDone: (r: Report | StopReason) => void;
}

/** Células, barra de execução e apoio ao lado. Serve ao notebook e aos desafios. `read` devolve as células neste instante. */
export function Bench({ base, cells, read: current, write: change, intro, verdict, side, check, study = 'treino-python', actions }: { base: Base; cells: NotebookCell[]; read: () => NotebookCell[]; write: Change; intro?: ReactNode; verdict?: ReactNode; side: ReactNode; check?: Checking; /** Origem do tempo de estudo. */ study?: string; actions?: ReactNode }) {
  const { notify } = useStore.getState();
  useStudyTime(study);
  const runner = useRunner(base, (cell) => current().find((c) => c.id === cell)?.text);
  const [removed, setRemoved] = useState<Removed[]>([]);
  const [files] = useState(() => base.tables.map((t) => `${t.name}.csv`));
  const handles = useRef(new Map<string, CellHandle>());
  const target = useRef<string | null>(cells.find((c) => c.kind === 'code')?.id ?? null);
  /** Para onde o foco vai depois que a lista mudar. */
  const pending = useRef<(() => void) | null>(null);
  const undo = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => { pending.current?.(); pending.current = null; });

  const code = (list: NotebookCell[]) => list.filter((c) => c.kind === 'code').map((c) => c.id);
  const focusCell = (cell: string) => { pending.current = () => handles.current.get(cell)?.focus(); };
  const add = (kind: NotebookCell['kind'], at: number) => {
    const cell: NotebookCell = { id: uid(), kind, text: '' };
    focusCell(cell.id);
    change((list) => insertCell(list, cell, at));
  };
  const restore = ({ cell, at }: Removed) => {
    if (!current().some((c) => c.id === cell.id)) { focusCell(cell.id); change((list) => insertCell(list, cell, at)); }
    setRemoved((all) => all.filter((r) => r.cell.id !== cell.id));
  };
  const make = (): Actions => ({
    run: (cell, next) => {
      check?.onStart();
      runner.run([cell]);
      if (!next) return;
      const list = current();
      const i = list.findIndex((c) => c.id === cell);
      const after = list.slice(i + 1).find((c) => c.kind === 'code');
      if (after) handles.current.get(after.id)?.focus(); else add('code', i + 1);
    },
    stop: runner.stop,
    change: (cell, text) => change((list) => list.map((c) => (c.id === cell ? { ...c, text } : c))),
    move: (cell, by) => {
      pending.current = () => { const b = document.getElementById(`celula-${cell}`); (b?.querySelector<HTMLElement>(`[data-move="${by}"]:enabled`) ?? b?.querySelector<HTMLElement>('[data-move]:enabled'))?.focus(); };
      change((list) => moveCell(list, cell, by));
    },
    remove: (cell) => {
      const list = current();
      const gone: Removed = { cell: list.find((c) => c.id === cell)!, at: list.findIndex((c) => c.id === cell) };
      pending.current = () => undo.current?.focus({ preventScroll: true });
      setRemoved((all) => [...all, gone]);
      change((list) => list.filter((c) => c.id !== cell));
      notify('Célula removida.', { label: 'Desfazer', run: () => restore(gone) });
    },
    add: (kind, after) => add(kind, current().findIndex((c) => c.id === after) + 1),
    runAbove: (cell) => runner.run(code(current().slice(0, current().findIndex((c) => c.id === cell)))),
    seen: (cell) => { target.current = cell; },
    handle: (cell, h) => { if (h) handles.current.set(cell, h); else handles.current.delete(cell); },
  });
  // As células só redesenham quando algo delas muda, então recebem sempre as mesmas funções.
  const latest = useRef<Actions>(null!) as RefObject<Actions>;
  latest.current = make();
  const [act] = useState<Actions>(() => ({
    run: (...a) => latest.current.run(...a), stop: () => latest.current.stop(), change: (...a) => latest.current.change(...a), move: (...a) => latest.current.move(...a), remove: (...a) => latest.current.remove(...a),
    add: (...a) => latest.current.add(...a), runAbove: (...a) => latest.current.runAbove(...a), seen: (...a) => latest.current.seen(...a), handle: (...a) => latest.current.handle(...a),
  }));

  const { status, shown } = runner;
  const busy = runner.checking || Object.values(shown).some((s) => s.state === 'running' || s.state === 'queued');
  const grade = async () => {
    check!.onStart();
    const list = current().flatMap((c, i): [number, string][] => (c.kind === 'code' && c.text.trim() ? [[i + 1, c.text]] : []));
    const r = await runner.check(list, check!.challenge);
    if (r) check!.onDone(r);
  };
  const ran = Object.keys(shown).length > 0;
  const write = (text: string) => {
    const h = target.current && handles.current.get(target.current);
    if (h) h.insert(text); else notify('Clique em uma célula de código para escrever nela.');
  };
  const latestRemoved = removed.at(-1);
  return (
    <div className="lab">
      <div className="lab-main">
        {intro}
        <div className="nb-bar">
          {busy ? <button className="btn danger" onClick={runner.stop}><Square size={16} aria-hidden /> Parar</button>
            : <button className={check ? 'btn ghost' : 'btn'} disabled={code(cells).length === 0} onClick={() => { check?.onStart(); runner.runAll(code(cells)); }}><ListRestart size={18} aria-hidden /> Executar tudo</button>}
          {check && !busy && <button className="btn" onClick={grade}><Check size={18} aria-hidden /> {check.label ?? 'Conferir'}</button>}
          {!busy && actions}
          <button className="btn ghost" onClick={runner.restart} disabled={status === 'preparing'}><RotateCcw size={17} aria-hidden /> Reiniciar</button>
          {latestRemoved && <button ref={undo} className="btn ghost" onClick={() => restore(latestRemoved)}><Undo2 size={17} aria-hidden /> Desfazer remoção</button>}
          <span className="muted" role="status">{status === 'preparing' ? (runner.checking ? 'A correção começa assim que o Python estiver pronto.' : 'Preparando o Python. Você já pode escrever.') : status === 'failed' ? 'O Python não abriu. Use Reiniciar para tentar de novo.' : runner.checking ? 'Conferindo…' : busy ? 'Executando…' : 'Python pronto'}</span>
        </div>
        {verdict}
        {!check && !ran && cells.some((c) => c.kind === 'code' && c.text) && <p className="muted">Os resultados não ficam guardados. Execute as células para vê-los.</p>}
        <p className="sr" id="editor-ajuda">Tab aumenta o recuo. Esc e depois Tab sai do editor.</p>
        <ol className="cells">{cells.map((c, i) => <CellView key={c.id} cell={c} n={i + 1} total={cells.length} shown={shown[c.id]} files={files} above={code(cells.slice(0, i)).length > 0} act={act} />)}</ol>
        <div className="row wrap">
          <button className="btn ghost" onClick={() => add('code', cells.length)}><Code2 size={18} aria-hidden /> Nova célula de código</button>
          <button className="btn ghost" onClick={() => add('text', cells.length)}><StickyNote size={18} aria-hidden /> Nova célula de texto</button>
        </div>
      </div>
      <aside className="panel" aria-label="Apoio">
        {side}
        <h2>Tabelas</h2>
        <SideTables base={base} onWrite={write} table={(t) => `pd.read_csv("${t}.csv")`} column={(c) => `"${c}"`} />
        <details className="dialect"><summary>Teclado</summary>
          <RichText text={'- **Ctrl+Enter** executa a célula.\n- **Shift+Enter** executa e vai para a próxima.\n- **Tab** aumenta o recuo e **Shift+Tab** diminui.\n- **Esc** e depois **Tab** sai do editor.'} />
        </details>
        <About versions={runner.versions} />
      </aside>
    </div>
  );
}

function NotebookView({ notebook, base }: { notebook: Notebook; base: Base }) {
  const { update, go } = useStore.getState();
  const { id } = notebook;
  const [deleting, setDeleting] = useState(false);
  const change = (fn: (n: Notebook) => Partial<Notebook>) => update((d) => ({ ...d, notebooks: d.notebooks.map((n) => (n.id === id ? { ...n, ...fn(n), updatedAt: new Date().toISOString() } : n)) }));
  return (
    <main className="page wide">
      <button className="back" onClick={() => go({ page: 'python', id: base.id })}><ArrowLeft size={18} aria-hidden /> Notebooks de {base.title}</button>
      <PageHead title={notebook.name || 'Notebook'} sub={`Base ${base.title}. Cada tabela é um arquivo CSV pronto para ler.`}>
        <button className="btn ghost" onClick={() => setDeleting(true)}><Trash2 size={17} aria-hidden /> Excluir</button>
      </PageHead>
      <Bench base={base} cells={notebook.cells} read={() => useStore.getState().data.notebooks.find((n) => n.id === id)?.cells ?? []} write={(fn) => change((n) => ({ cells: fn(n.cells) }))}
        side={<label className="field">Nome do notebook<input maxLength={60} value={notebook.name} onChange={(e) => change(() => ({ name: e.target.value }))} onBlur={() => { if (!notebook.name.trim()) change(() => ({ name: 'Notebook' })); }} /></label>} />
      {deleting && <RemoveNotebook notebook={notebook} onDone={() => go({ page: 'python', id: base.id })} onCancel={() => setDeleting(false)} />}
    </main>
  );
}

export function NotebookPage({ id }: { id: string }) {
  const notebook = useStore((s) => s.data.notebooks.find((n) => n.id === id));
  const base = notebook && findBase(notebook.base);
  return base ? <NotebookView notebook={notebook} base={base} /> : null;
}
