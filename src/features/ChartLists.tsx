import { ArrowLeft, ChartColumn, Plus } from 'lucide-react';
import { bases, chartChallenges, findBase } from '../content';
import type { Base } from '../domain/bases';
import { uid, useStore } from '../store';
import { PageHead, Segmented } from '../ui/bits';
import { ChallengeLevels, LabList } from './SqlChallenges';

type Page = 'desafios-graficos' | 'graficos' | 'paineis';

export function ChartList() {
  const go = useStore((s) => s.go);
  return <LabList title="Praticar gráficos" text="Monte gráficos e painéis e chegue a conclusões de negócio." name="chart" list={chartChallenges} onOpen={(id) => go({ page: 'desafios-graficos', id })} />;
}

/** Topo comum dos desafios, da exploração e dos painéis. */
export function ChartHead({ base, page }: { base: Base; page: Page }) {
  const go = useStore((s) => s.go);
  return (
    <>
      <button className="back" onClick={() => go({ page: 'revisar' })}><ArrowLeft size={18} aria-hidden /> Treinos</button>
      <PageHead title={`Gráficos: ${base.title}`} sub={base.summary}>
        <Segmented label="Base" value={base.id} options={bases.map((b) => ({ value: b.id, label: b.title }))} onChange={(id) => go({ page, id })} />
        <Segmented label="Modo" value={page} options={[{ value: 'desafios-graficos', label: 'Desafios' }, { value: 'graficos', label: 'Explorar' }, { value: 'paineis', label: 'Painéis' }]} onChange={(p) => go({ page: p, id: base.id })} />
      </PageHead>
    </>
  );
}

export function ChartChallengesPage({ id }: { id: string }) {
  const go = useStore((s) => s.go);
  return (
    <main className="page wide">
      <ChartHead base={findBase(id)!} page="desafios-graficos" />
      <ChallengeLevels list={chartChallenges(id)} onOpen={(c) => go({ page: 'desafio-grafico', id: c })} />
    </main>
  );
}

export function BoardsPage({ id }: { id: string }) {
  const { data, go, saveBoard } = useStore();
  const boards = data.boards.filter((b) => b.base === id);
  const create = () => { const board = uid(); saveBoard({ id: board, base: id, title: `Painel ${boards.length + 1}`, filters: [], charts: [] }); go({ page: 'painel', id: board }); };
  return (
    <main className="page wide">
      <ChartHead base={findBase(id)!} page="paineis" />
      <section>
        <p className="muted">Um painel reúne até seis gráficos com um filtro comum. Tudo fica salvo no seu computador.</p>
        {boards.length > 0 && (
          <ul className="list challenges">{boards.map((b) => (
            <li key={b.id}><button className="list-main" onClick={() => go({ page: 'painel', id: b.id })}><ChartColumn size={24} aria-hidden /><span><b>{b.title}</b><small>{b.charts.length === 1 ? '1 gráfico' : `${b.charts.length} gráficos`}</small></span></button></li>
          ))}</ul>
        )}
        <div><button className="btn" onClick={create}><Plus size={18} aria-hidden /> Novo painel</button></div>
      </section>
    </main>
  );
}
