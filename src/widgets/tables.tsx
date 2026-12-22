import { Fragment, useState } from 'react';
import { CodeBlock, Readout, Segmented } from '../ui/bits';
import { mean, num } from './math';

const cls = (on: boolean, off = 'dim') => (on ? 'hit' : off);

// ---------- JOIN ----------
const CLIENTS = [{ id: 1, nome: 'Ana' }, { id: 2, nome: 'Bia' }, { id: 3, nome: 'Caio' }];
const ORDERS = [{ cid: 1, valor: 80 }, { cid: 1, valor: 45 }, { cid: 3, valor: 120 }, { cid: 9, valor: 60 }];
type Join = 'INNER' | 'LEFT' | 'RIGHT' | 'FULL';
const JOIN_TEXT: Record<Join, string> = {
  INNER: 'Só entram linhas com par. Bia não tem pedido e o pedido do cliente 9 não tem cadastro: os dois ficam de fora.',
  LEFT: 'Todos os clientes entram. Bia aparece com NULL no valor, porque não tem pedido.',
  RIGHT: 'Todos os pedidos entram. O pedido do cliente 9 aparece com NULL no nome.',
  FULL: 'Todo mundo entra. Quem não tem par, de qualquer lado, recebe NULL do outro.',
};
export function Joins() {
  const [type, setType] = useState<Join>('INNER');
  const keepLeft = type === 'LEFT' || type === 'FULL';
  const keepRight = type === 'RIGHT' || type === 'FULL';
  const rows: { nome: string | null; valor: number | null }[] = [
    ...CLIENTS.flatMap<{ nome: string | null; valor: number | null }>((c) => {
      const mine = ORDERS.filter((o) => o.cid === c.id);
      return mine.length ? mine.map((o) => ({ nome: c.nome, valor: o.valor })) : keepLeft ? [{ nome: c.nome, valor: null }] : [];
    }),
    ...(keepRight ? ORDERS.filter((o) => !CLIENTS.some((c) => c.id === o.cid)).map((o) => ({ nome: null, valor: o.valor })) : []),
  ];
  return (
    <>
      <Segmented label="Tipo de JOIN" value={type} onChange={setType} options={(['INNER', 'LEFT', 'RIGHT', 'FULL'] as const).map((v) => ({ value: v, label: v }))} />
      <div className="tables">
        <table><caption>clientes</caption><thead><tr><th>id</th><th>nome</th></tr></thead>
          <tbody>{CLIENTS.map((c) => <tr key={c.id} className={cls(keepLeft || ORDERS.some((o) => o.cid === c.id))}><td>{c.id}</td><td>{c.nome}</td></tr>)}</tbody></table>
        <table><caption>pedidos</caption><thead><tr><th>cliente_id</th><th>valor</th></tr></thead>
          <tbody>{ORDERS.map((o, i) => <tr key={i} className={cls(keepRight || CLIENTS.some((c) => c.id === o.cid))}><td>{o.cid}</td><td>{o.valor}</td></tr>)}</tbody></table>
        <table className="result"><caption>resultado ({rows.length} linhas)</caption><thead><tr><th>nome</th><th>valor</th></tr></thead>
          <tbody>{rows.map((r, i) => <tr key={`${type}${i}`}><td>{r.nome ?? <em>NULL</em>}</td><td>{r.valor ?? <em>NULL</em>}</td></tr>)}</tbody></table>
      </div>
      <Readout>{JOIN_TEXT[type]}</Readout>
    </>
  );
}

// ---------- GROUP BY ----------
const SALES = [
  { vendedor: 'Lia', cidade: 'Recife', valor: 120 }, { vendedor: 'Noa', cidade: 'Natal', valor: 80 },
  { vendedor: 'Lia', cidade: 'Natal', valor: 200 }, { vendedor: 'Téo', cidade: 'Recife', valor: 50 },
  { vendedor: 'Noa', cidade: 'Recife', valor: 160 }, { vendedor: 'Lia', cidade: 'Recife', valor: 40 },
];
type Agg = 'SUM' | 'AVG' | 'COUNT';
export function GroupBy() {
  const [by, setBy] = useState<'vendedor' | 'cidade'>('vendedor');
  const [agg, setAgg] = useState<Agg>('SUM');
  const groups = [...new Set(SALES.map((s) => s[by]))];
  const [picked, setPicked] = useState<string>('Lia');
  const focus = groups.includes(picked) ? picked : groups[0]!;
  const calc = (g: string) => {
    const v = SALES.filter((s) => s[by] === g).map((s) => s.valor);
    return agg === 'COUNT' ? num(v.length) : agg === 'SUM' ? num(v.reduce((a, b) => a + b, 0)) : num(mean(v), 1);
  };
  const pandas = { SUM: 'sum', AVG: 'mean', COUNT: 'count' }[agg];
  const inGroup = SALES.filter((s) => s[by] === focus);
  return (
    <>
      <div className="row wrap">
        <Segmented label="Agrupar por" value={by} onChange={setBy} options={[{ value: 'vendedor', label: 'por vendedor' }, { value: 'cidade', label: 'por cidade' }]} />
        <Segmented label="Função" value={agg} onChange={setAgg} options={(['SUM', 'AVG', 'COUNT'] as const).map((v) => ({ value: v, label: v }))} />
      </div>
      <div className="tables">
        <table><caption>vendas</caption><thead><tr><th>vendedor</th><th>cidade</th><th>valor</th></tr></thead>
          <tbody>{SALES.map((s, i) => <tr key={i} className={cls(s[by] === focus)}><td>{s.vendedor}</td><td>{s.cidade}</td><td>{s.valor}</td></tr>)}</tbody></table>
        <table className="result"><caption>resultado (escolha um grupo)</caption><thead><tr><th>{by}</th><th>{agg.toLowerCase()}</th></tr></thead>
          <tbody>{groups.map((g) => <tr key={g} className={g === focus ? 'hit' : ''}><td><button className="linkish" aria-pressed={g === focus} onClick={() => setPicked(g)}>{g}</button></td><td>{calc(g)}</td></tr>)}</tbody></table>
      </div>
      <CodeBlock code={`-- SQL\nSELECT ${by}, ${agg}(valor) FROM vendas GROUP BY ${by};\n# pandas\ndf.groupby("${by}")["valor"].${pandas}()`} />
      <Readout>{focus} reúne {inGroup.length} {inGroup.length === 1 ? 'linha' : 'linhas'} ({inGroup.map((s) => s.valor).join(', ')}), que viram uma só: {calc(focus)}.</Readout>
    </>
  );
}

// ---------- Contexto de filtro (DAX) ----------
const FACTS = [
  { cat: 'Bebidas', reg: 'Norte', v: 100 }, { cat: 'Bebidas', reg: 'Sul', v: 300 },
  { cat: 'Doces', reg: 'Norte', v: 150 }, { cat: 'Doces', reg: 'Sul', v: 50 },
  { cat: 'Pães', reg: 'Norte', v: 250 }, { cat: 'Pães', reg: 'Sul', v: 150 },
];
const CATS = ['Bebidas', 'Doces', 'Pães'];
export function FilterContext() {
  const [reg, setReg] = useState<'Todas' | 'Norte' | 'Sul'>('Todas');
  const [cell, setCell] = useState('Bebidas');
  const sum = (cat?: string) => FACTS.filter((f) => (reg === 'Todas' || f.reg === reg) && (!cat || f.cat === cat)).reduce((a, f) => a + f.v, 0);
  const all = sum();
  return (
    <>
      <Segmented label="Segmentador de região" value={reg} onChange={setReg} options={(['Todas', 'Norte', 'Sul'] as const).map((v) => ({ value: v, label: v === 'Todas' ? 'Todas as regiões' : v }))} />
      <div className="tables">
        <table><caption>matriz do relatório</caption>
          <thead><tr><th>Categoria</th><th>[Receita]</th><th>com ALL(Categoria)</th><th>% do total</th></tr></thead>
          <tbody>
            {CATS.map((c) => <tr key={c} className={c === cell ? 'hit' : ''}><td><button className="linkish" aria-pressed={c === cell} onClick={() => setCell(c)}>{c}</button></td><td>{sum(c)}</td><td>{all}</td><td>{num((sum(c) / all) * 100, 1)}%</td></tr>)}
            <tr className="total"><td>Total</td><td>{all}</td><td>{all}</td><td>100,0%</td></tr>
          </tbody></table>
        <table><caption>linhas que entram na conta de {cell}</caption><thead><tr><th>categoria</th><th>região</th><th>valor</th></tr></thead>
          <tbody>{FACTS.map((f, i) => <tr key={i} className={cls(f.cat === cell && (reg === 'Todas' || f.reg === reg))}><td>{f.cat}</td><td>{f.reg}</td><td>{f.v}</td></tr>)}</tbody></table>
      </div>
      <Readout>Na linha {cell}, os filtros são categoria = {cell}{reg !== 'Todas' && ` e região = ${reg}`}. ALL remove só o filtro de categoria{reg !== 'Todas' && ', e a região continua valendo'}: {sum(cell)} ÷ {all} = {num((sum(cell) / all) * 100, 1)}%.</Readout>
    </>
  );
}

// ---------- Particionamento ----------
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export function Partition() {
  const [filter, setFilter] = useState<'ano' | 'tri' | 'mes'>('mes');
  const [parted, setParted] = useState<'sim' | 'nao'>('sim');
  const [cols, setCols] = useState<'todas' | 'duas'>('todas');
  const wanted = { ano: MONTHS, tri: ['jan', 'fev', 'mar'], mes: ['mar'] }[filter];
  const read = parted === 'sim' ? wanted : MONTHS;
  const gb = read.length * 10 * (cols === 'duas' ? 0.1 : 1);
  return (
    <>
      <div className="row wrap">
        <Segmented label="Filtro" value={filter} onChange={setFilter} options={[{ value: 'ano', label: 'Ano todo' }, { value: 'tri', label: '1º trimestre' }, { value: 'mes', label: 'Só março' }]} />
        <Segmented label="Partição" value={parted} onChange={setParted} options={[{ value: 'nao', label: 'Sem partição' }, { value: 'sim', label: 'Partição por mês' }]} />
        <Segmented label="Colunas" value={cols} onChange={setCols} options={[{ value: 'todas', label: 'SELECT *' }, { value: 'duas', label: '2 de 20 colunas' }]} />
      </div>
      <div className="blocks">
        {MONTHS.map((m) => {
          const on = read.includes(m);
          return (
            <div key={m} className={`block ${on ? 'on' : ''}`}>
              <span style={{ height: on ? (cols === 'duas' ? '10%' : '100%') : 0 }} />
              <b>{m}</b><small>{on ? 'lido' : 'pulado'}</small>
            </div>
          );
        })}
      </div>
      <Readout>A consulta lê <strong>{num(gb)} GB de 120 GB</strong>{parted === 'nao' && filter !== 'ano' ? '. Sem partição, é preciso abrir tudo para descobrir o que serve.' : cols === 'duas' ? '. O formato colunar deixa pular as colunas que não foram pedidas.' : '.'} <small>Exemplo ilustrativo, com blocos de 10 GB e colunas de mesmo tamanho.</small></Readout>
    </>
  );
}

// ---------- Modelo estrela ----------
const DIMS = [
  { id: 'Produto', attr: 'categoria', key: 'produto_id', x: 80, y: 50 },
  { id: 'Cliente', attr: 'cidade', key: 'cliente_id', x: 420, y: 50 },
  { id: 'Tempo', attr: 'mes', key: 'tempo_id', x: 80, y: 210 },
  { id: 'Loja', attr: 'regiao', key: 'loja_id', x: 420, y: 210 },
];
export function Star() {
  const [on, setOn] = useState<string[]>(['Produto']);
  const used = DIMS.filter((d) => on.includes(d.id));
  const attrs = used.map((d) => `${d.id.toLowerCase()}.${d.attr}`);
  const sql = [
    `SELECT ${[...attrs, 'SUM(vendas.valor) AS receita'].join(', ')}`,
    'FROM vendas',
    ...used.map((d) => `JOIN ${d.id.toLowerCase()} ON ${d.id.toLowerCase()}.id = vendas.${d.key}`),
    ...(attrs.length ? [`GROUP BY ${attrs.join(', ')}`] : []),
  ].join('\n') + ';';
  const toggle = (id: string) => setOn((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]));
  return (
    <>
      <div className="star">
        <svg viewBox="0 0 500 260" aria-hidden>
          {DIMS.map((d) => <line key={d.id} x1={250} y1={130} x2={d.x} y2={d.y} className={on.includes(d.id) ? 'edge on' : 'edge'} />)}
        </svg>
        <div className="star-fact"><b>Vendas</b><small>fato: valor, quantidade</small></div>
        {DIMS.map((d) => (
          <button key={d.id} className="star-dim" aria-pressed={on.includes(d.id)} style={{ left: `${d.x / 5}%`, top: `${d.y / 2.6}%` }} onClick={() => toggle(d.id)}>
            <b>{d.id}</b><small>{d.attr}</small>
          </button>
        ))}
      </div>
      <Readout>A pergunta é: qual é a receita{used.length ? ` por ${used.map((d) => ({ categoria: 'categoria', cidade: 'cidade', mes: 'mês', regiao: 'região' })[d.attr]).join(' e ')}` : ' total'}?</Readout>
      <CodeBlock code={sql} />
    </>
  );
}

// ---------- Fluxo e comparação, usados por várias lições ----------
export function Flow({ nodes }: { nodes: { label: string; detail: string }[] }) {
  const [at, setAt] = useState(0);
  return (
    <>
      <div className="flow">
        {nodes.map((n, i) => (
          <Fragment key={n.label}>
            {i > 0 && <span className={`pipe ${i <= at ? 'on' : ''}`} aria-hidden />}
            <button className={i < at ? 'past' : ''} aria-pressed={i === at} onClick={() => setAt(i)}>{n.label}</button>
          </Fragment>
        ))}
      </div>
      <Readout><strong>{nodes[at]!.label}.</strong> {nodes[at]!.detail}</Readout>
      <div className="row">
        <button className="btn ghost small" disabled={at === 0} onClick={() => setAt(at - 1)}>Etapa anterior</button>
        <button className="btn ghost small" disabled={at === nodes.length - 1} onClick={() => setAt(at + 1)}>Próxima etapa</button>
      </div>
    </>
  );
}

export function Compare({ options }: { options: { label: string; detail: string; points: string[]; code?: string }[] }) {
  const [label, setLabel] = useState(options[0]!.label);
  const o = options.find((x) => x.label === label) ?? options[0]!;
  return (
    <>
      <Segmented label="Comparar" value={o.label} onChange={setLabel} options={options.map((x) => ({ value: x.label, label: x.label }))} />
      <div className="compare" key={o.label} aria-live="polite">
        <p>{o.detail}</p>
        <ul>{o.points.map((p) => <li key={p}>{p}</li>)}</ul>
        {o.code && <CodeBlock code={o.code} />}
      </div>
    </>
  );
}
