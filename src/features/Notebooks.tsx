import { ArrowLeft, NotebookText, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { bases, findBase, pythonChallenges } from '../content';
import type { Base } from '../domain/bases';
import { firstCode, freeName, type Notebook } from '../domain/notebook';
import { uid, useStore } from '../store';
import { Confirm, PageHead, Segmented } from '../ui/bits';
import { ChallengeLevels, LabList } from './SqlChallenges';

/** Topo comum dos notebooks e da lista de desafios. */
export function PythonHead({ base, page }: { base: Base; page: 'python' | 'desafios-python' }) {
  const go = useStore((s) => s.go);
  return (
    <>
      <button className="back" onClick={() => go({ page: 'revisar' })}><ArrowLeft size={18} aria-hidden /> Treinos</button>
      <PageHead title={`Python: ${base.title}`} sub={base.summary}>
        <Segmented label="Base" value={base.id} options={bases.map((b) => ({ value: b.id, label: b.title }))} onChange={(id) => go({ page, id })} />
        <Segmented label="Modo" value={page} options={[{ value: 'desafios-python', label: 'Desafios' }, { value: 'python', label: 'Notebooks' }]} onChange={(p) => go({ page: p, id: base.id })} />
      </PageHead>
    </>
  );
}

/** Entrada do treino de Python na aba Treinos. */
export function PythonList() {
  const go = useStore((s) => s.go);
  return <LabList title="Praticar Python" text="Resolva desafios com pandas ou analise as bases em um notebook seu, sem instalar nada." name="py" list={pythonChallenges} onOpen={(id) => go({ page: 'desafios-python', id })} />;
}

export function PythonChallengesPage({ id }: { id: string }) {
  const go = useStore((s) => s.go);
  return (
    <main className="page wide">
      <PythonHead base={findBase(id)!} page="desafios-python" />
      <ChallengeLevels list={pythonChallenges(id)} onOpen={(c) => go({ page: 'desafio-python', id: c })} />
    </main>
  );
}

export function RemoveNotebook({ notebook, onDone, onCancel }: { notebook: Notebook; onDone: () => void; onCancel: () => void }) {
  const { update } = useStore.getState();
  return <Confirm title="Excluir este notebook?" text={`"${notebook.name}" e tudo o que você escreveu nele serão apagados. Isso não pode ser desfeito.`} action="Excluir" onNo={onCancel} onYes={() => { onDone(); update((d) => ({ ...d, notebooks: d.notebooks.filter((n) => n.id !== notebook.id) })); }} />;
}

export function NotebooksPage({ id }: { id: string }) {
  const { data, go, update } = useStore();
  const base = findBase(id)!;
  const mine = data.notebooks.filter((n) => n.base === id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const [removing, setRemoving] = useState<Notebook | null>(null);
  const create = () => {
    const table = (base.tables.find((t) => t.columns.some((c) => c.type === 'date') && t.columns.some((c) => c.ref)) ?? base.tables[0]!).name;
    const notebook: Notebook = { id: uid(), name: freeName(mine.map((n) => n.name)), base: id, updatedAt: new Date().toISOString(), cells: [{ id: uid(), kind: 'code', text: firstCode(table) }] };
    update((d) => ({ ...d, notebooks: [notebook, ...d.notebooks] }));
    go({ page: 'notebook', id: notebook.id });
  };
  return (
    <main className="page wide">
      <PythonHead base={base} page="python" />
      <section>
        <p className="muted">Um notebook reúne código, resultados e anotações na mesma página. O que você escreve fica salvo no seu computador, e os resultados são refeitos ao executar.</p>
        {mine.length > 0 && (
          <ul className="list challenges notebooks">{mine.map((n) => (
            <li key={n.id}><button className="list-main" onClick={() => go({ page: 'notebook', id: n.id })}><NotebookText size={24} aria-hidden /><span><b>{n.name}</b><small>{n.cells.length === 1 ? '1 célula' : `${n.cells.length} células`}, mudou em {new Date(n.updatedAt).toLocaleDateString('pt-BR')}</small></span></button>
              <button className="icon-btn" aria-label={`Excluir ${n.name}`} title="Excluir" onClick={() => setRemoving(n)}><Trash2 size={18} /></button></li>
          ))}</ul>
        )}
        <div><button className="btn" onClick={create}><Plus size={18} aria-hidden /> Novo notebook</button></div>
      </section>
      {removing && <RemoveNotebook notebook={removing} onDone={() => setRemoving(null)} onCancel={() => setRemoving(null)} />}
    </main>
  );
}
