import { ArrowLeft, ChartColumn, Database } from 'lucide-react';
import { useEffect, useState } from 'react';
import { bases, findBase, loadCsv } from '../content';
import { COLUMN_TYPES, readTable, type Base, type BaseTable, type Cell } from '../domain/bases';
import { useStore } from '../store';
import { CodeBlock, Confirm, PageHead, RichText, Segmented } from '../ui/bits';
import { Icon } from '../ui/Icon';

const SAMPLE = 6;

/** Bases disponíveis, para a aba Treinos. */
export function BaseList() {
  const go = useStore((s) => s.go);
  return (
    <section><h2>Bases de treino</h2>
      <p className="muted">Dados fictícios para explorar, com dicionário e problemas de qualidade como os do trabalho.</p>
      <ul className="list bases">{bases.map((b) => (
        <li key={b.id}><button className="list-main" onClick={() => go({ page: 'base', id: b.id })}><Icon name={b.icon} size={26} /><span><b>{b.title}</b><small>{b.summary}</small></span></button></li>
      ))}</ul>
    </section>
  );
}

const role = (c: BaseTable['columns'][number]) => [c.key && 'Identifica a linha.', c.ref && `Liga com ${c.ref}.`, c.empty && 'Pode ficar vazia.'].filter(Boolean).join(' ');
const isNumber = (c: BaseTable['columns'][number]) => c.type === 'integer' || c.type === 'decimal';

function TableView({ base, table }: { base: Base; table: BaseTable }) {
  const [rows, setRows] = useState<Cell[][] | null>(null);
  useEffect(() => {
    let on = true;
    loadCsv(base.id, table.name).then((csv) => { if (on) setRows(readTable(table, csv)); });
    return () => { on = false; };
  }, [base, table]);
  const linked = base.tables.flatMap((t) => t.columns.filter((c) => c.ref?.startsWith(`${table.name}.`)).map((c) => `${t.name}.${c.name}`));
  return (
    <section className="panel" aria-label={`Tabela ${table.name}`}>
      <h2>{table.name}</h2>
      <p><b>Cada linha é:</b> {table.row}{rows && ` São ${rows.length.toLocaleString('pt-BR')} linhas.`}</p>
      {linked.length > 0 && <p className="muted">Usada por {linked.join(', ')}.</p>}
      <div className="scroll-x" tabIndex={0} role="group" aria-label={`Colunas de ${table.name}`}>
        <table>
          <thead><tr><th scope="col">Coluna</th><th scope="col">Tipo</th><th scope="col">O que significa</th><th scope="col">Papel</th></tr></thead>
          <tbody>{table.columns.map((c) => <tr key={c.name}><th scope="row"><code>{c.name}</code></th><td>{COLUMN_TYPES[c.type]}</td><td>{c.text}</td><td>{role(c)}</td></tr>)}</tbody>
        </table>
      </div>
      <h3>Primeiras linhas</h3>
      {rows && (
        <div className="scroll-x" tabIndex={0} role="group" aria-label={`Exemplos de ${table.name}`}>
          <table className="sample">
            <thead><tr>{table.columns.map((c) => <th key={c.name} scope="col" className={isNumber(c) ? 'num' : undefined}>{c.name}</th>)}</tr></thead>
            <tbody>{rows.slice(0, SAMPLE).map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j} className={v === null ? 'none' : isNumber(table.columns[j]!) ? 'num' : undefined}>{v ?? 'vazio'}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function Issues({ base }: { base: Base }) {
  const [state, setState] = useState<'hidden' | 'asking' | 'shown'>('hidden');
  return (
    <section className="panel"><h2>Problemas desta base</h2>
      {state === 'shown' ? (
        <ul className="issues">{base.issues.map((x) => (
          <li key={x.title}><h3>{x.title}</h3><p className="muted">{x.column ? `${x.table}.${x.column}` : x.table}, {x.rows.toLocaleString('pt-BR')} linhas</p><p>{x.text}</p><CodeBlock code={x.sql} /></li>
        ))}</ul>
      ) : (
        <><p>Há {base.issues.length} problemas propositais nos dados, como repetição, ausência e formato inconsistente. Tente encontrá-los antes de ver a lista.</p>
          <button className="btn ghost" onClick={() => setState('asking')}>Ver a lista de problemas</button></>
      )}
      {state === 'asking' && <Confirm title="Ver os problemas?" text="A lista mostra onde está cada problema e a consulta que o encontra. Ela revela respostas de quem ainda quer investigar." action="Mostrar" onYes={() => setState('shown')} onNo={() => setState('hidden')} />}
    </section>
  );
}

export function BasePage({ id }: { id: string }) {
  const go = useStore((s) => s.go);
  const base = findBase(id)!;
  const [name, setName] = useState(base.tables[0]!.name);
  const table = base.tables.find((t) => t.name === name)!;
  return (
    <main className="page">
      <button className="back" onClick={() => go({ page: 'revisar' })}><ArrowLeft size={18} aria-hidden /> Treinos</button>
      <PageHead title={base.title} sub="Dados fictícios. Nenhuma linha se refere a pessoa ou empresa real.">
        <button className="btn" onClick={() => go({ page: 'sql', id })}><Database size={18} aria-hidden /> Consultar com SQL</button>
        <button className="btn ghost" onClick={() => go({ page: 'graficos', id })}><ChartColumn size={18} aria-hidden /> Montar gráficos</button>
      </PageHead>
      <section className="panel"><RichText text={base.context} /></section>
      <div className="base-tables">
        <Segmented label="Tabela" value={name} options={base.tables.map((t) => ({ value: t.name, label: t.name }))} onChange={setName} />
        <TableView key={name} base={base} table={table} />
      </div>
      <Issues base={base} />
    </main>
  );
}
