import { ArrowLeft, NotebookText, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { bases, findBase } from '../content';
import { firstCode, freeName, type Notebook } from '../domain/notebook';
import { uid, useStore } from '../store';
import { Confirm, PageHead, Segmented } from '../ui/bits';
import { Icon } from '../ui/Icon';

const many = (n: number) => (n === 0 ? 'Nenhum notebook ainda' : n === 1 ? '1 notebook' : `${n} notebooks`);

/** Entrada do treino de Python na aba Treinos. */
export function PythonList() {
  const { data, go } = useStore();
  return (
    <section><h2>Praticar Python</h2>
      <p className="muted">Analise as bases em um notebook, com pandas e gráficos, sem instalar nada.</p>
      <ul className="list bases lab-list py-list">{bases.map((b) => (
        <li key={b.id}><button className="list-main" onClick={() => go({ page: 'python', id: b.id })}><Icon name={b.icon} size={26} /><span><b>{b.title}</b><small>{many(data.notebooks.filter((n) => n.base === b.id).length)}</small></span></button></li>
      ))}</ul>
    </section>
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
      <button className="back" onClick={() => go({ page: 'revisar' })}><ArrowLeft size={18} aria-hidden /> Treinos</button>
      <PageHead title={`Python: ${base.title}`} sub={base.summary}>
        <Segmented label="Base" value={id} options={bases.map((b) => ({ value: b.id, label: b.title }))} onChange={(b) => go({ page: 'python', id: b })} />
      </PageHead>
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
