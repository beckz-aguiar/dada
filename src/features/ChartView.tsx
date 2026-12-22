import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { Subject } from '../domain/bases';
import { axis, formatOf, formatValue, GRAINS, measureName, type Chart, type ChartData, type Format, type Point } from '../domain/chart';

/** Largura real, para que o texto do gráfico não encolha com a janela. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const o = new ResizeObserver(([e]) => setWidth(Math.floor(e!.contentRect.width)));
    o.observe(ref.current!);
    return () => o.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Barras deitadas: cabem nomes longos, e cada uma traz o próprio valor. */
function Bars({ points, format, label }: { points: Point[]; format: Format; label: string }) {
  const known = points.flatMap((p) => p.value ?? []);
  const lo = Math.min(0, ...known);
  const span = Math.max(0, ...known) - lo || 1;
  const at = (v: number) => ((v - lo) / span) * 100;
  return (
    <ul className="hbars" aria-label={label}>
      {points.map((p) => (
        <li key={p.key}>
          <span className="name" title={p.label}>{p.label}</span>
          <span className="track" aria-hidden>{p.value !== null && <i className={p.value < 0 ? 'neg' : ''} style={{ left: `${at(Math.min(0, p.value))}%`, width: `${Math.abs(at(p.value) - at(0))}%` }} />}</span>
          <b>{formatValue(p.value, format)}</b>
        </li>
      ))}
    </ul>
  );
}

const LEFT = 76;
const RIGHT = 28;
const TOP = 14;
const BOTTOM = 32;

/** Colunas, linha ou dispersão, com leitura por mouse ou setas. */
function Plot({ kind, points, x: fx, y: fy, names, height, label }: { kind: 'column' | 'line' | 'scatter'; points: Point[]; x: Format; y: Format; names: { x: string; y: string }; height: number; label: string }) {
  const [ref, width] = useWidth();
  const [on, setOn] = useState<number | null>(null);
  /** O mouse só apaga a leitura que ele mesmo abriu. */
  const byKey = useRef(false);
  const scatter = kind === 'scatter';
  const all = scatter ? points.filter((p) => p.value !== null && p.value2 !== null) : points;
  const ys = all.flatMap((p) => (scatter ? p.value2 : p.value) ?? []);
  if (ys.length === 0) return <p className="muted">Não há valores para desenhar com estas escolhas.</p>;

  const h = height + (scatter ? 20 : 0);
  const bottom = BOTTOM + (scatter ? 20 : 0);
  const right = width - RIGHT;
  const ay = axis(ys, kind === 'column');
  const ax = scatter ? axis(all.map((p) => p.value!), false) : null;
  const sy = (v: number) => h - bottom - ((v - ay.min) / (ay.max - ay.min)) * (h - bottom - TOP);
  const band = (right - LEFT) / Math.max(1, all.length);
  const sx = (p: Point, i: number) => (ax ? LEFT + ((p.value! - ax.min) / (ax.max - ax.min)) * (right - LEFT) : LEFT + band * (i + 0.5));
  const yOf = (p: Point) => (scatter ? p.value2 : p.value);
  const every = Math.max(1, Math.ceil(Math.max(...all.map((p) => p.label.length * 7.2 + 14)) / band));
  const thick = Math.min(24, Math.max(1, band - 2));
  const zero = sy(Math.max(ay.min, Math.min(ay.max, 0)));

  const move = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const [mx, my] = [e.clientX - box.left, e.clientY - box.top];
    let best = 0;
    let gap = Infinity;
    all.forEach((p, i) => {
      const d = Math.hypot(sx(p, i) - mx, scatter ? sy(p.value2!) - my : 0);
      if (d < gap) { gap = d; best = i; }
    });
    byKey.current = false;
    setOn(best);
  };
  const key = (e: KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (e.key === 'Escape') setOn(null);
    if (!by) return;
    e.preventDefault();
    byKey.current = true;
    setOn((i) => (i === null ? (by > 0 ? 0 : all.length - 1) : Math.max(0, Math.min(all.length - 1, i + by))));
  };
  let path = '';
  let pen = false;
  if (kind === 'line') all.forEach((p, i) => { if (p.value === null) { pen = false; return; } path += `${pen ? 'L' : 'M'}${sx(p, i).toFixed(1)} ${sy(p.value).toFixed(1)}`; pen = true; });
  const column = (p: Point, i: number) => {
    const y = sy(p.value!);
    const r = Math.min(4, thick / 2, Math.abs(zero - y));
    const [l, t] = [sx(p, i) - thick / 2, y < zero ? 1 : -1];
    return `M${l} ${zero}V${y + r * t}Q${l} ${y} ${l + r} ${y}H${l + thick - r}Q${l + thick} ${y} ${l + thick} ${y + r * t}V${zero}Z`;
  };
  // Nome ao lado do ponto só onde cabe sem cobrir outro nome ou ponto; os demais aparecem ao apontar.
  const labels: { key: string; label: string; x: number; y: number; w: number }[] = [];
  if (scatter && all.length <= 12) all.forEach((p, i) => {
    const w = p.label.length * 7.2;
    const [px, py] = [sx(p, i), sy(p.value2!)];
    const spot = [[px + 11, py + 4], [px - 11 - w, py + 4], [px - w / 2, py - 13], [px - w / 2, py + 22]].find(([x, y]) => x! >= LEFT && x! + w <= width && y! > 10 && y! < h - bottom
      && labels.every((o) => x! > o.x + o.w + 4 || x! + w + 4 < o.x || Math.abs(y! - o.y) > 14)
      && all.every((q, j) => { const [qx, qy] = [sx(q, j), sy(q.value2!)]; return qx < x! - 8 || qx > x! + w + 8 || Math.abs(qy - (y! - 4)) > 13; }));
    if (spot) labels.push({ key: p.key, label: p.label, x: spot[0]!, y: spot[1]!, w });
  });
  const current = on === null ? undefined : all[on];
  const near = current ? sx(current, on!) : 0;
  const text = current && (scatter ? `${current.label}: ${names.x} ${formatValue(current.value, fx)}, ${names.y} ${formatValue(current.value2, fy)}` : `${current.label}: ${formatValue(current.value, fy)}`);
  return (
    <div ref={ref} className="plot-box" role="group" tabIndex={0} aria-label={`${label}. Use as setas para ler cada ponto.`} onKeyDown={key} onBlur={(e) => { if (document.activeElement !== e.currentTarget) setOn(null); /* trocar de janela mantém a leitura */ }}>
      {width > 0 && (
        <svg className="plot" width={width} height={h} aria-hidden onPointerMove={move} onPointerLeave={() => { if (!byKey.current) setOn(null); }}>
          {ay.ticks.map((t) => <g key={t}><line className="grid" x1={LEFT} x2={right} y1={sy(t)} y2={sy(t)} /><text x={LEFT - 8} y={sy(t) + 4} textAnchor="end">{formatValue(t, fy, true)}</text></g>)}
          {ax && ax.ticks.map((t) => <text key={t} x={LEFT + ((t - ax.min) / (ax.max - ax.min)) * (right - LEFT)} y={h - bottom + 20} textAnchor="middle">{formatValue(t, fx, true)}</text>)}
          {scatter && <text className="strong" x={(LEFT + right) / 2} y={h - 8} textAnchor="middle">{names.x}</text>}
          {!scatter && all.map((p, i) => i % every === 0 && <text key={p.key} x={sx(p, i)} y={h - bottom + 20} textAnchor="middle">{p.label}</text>)}
          {!scatter && current && <line className="cross" x1={near} x2={near} y1={TOP} y2={h - bottom} />}
          {kind === 'column' && <><line className="axis" x1={LEFT} x2={right} y1={zero} y2={zero} />{all.map((p, i) => p.value !== null && <path key={p.key} className={`fill s1 ${on === i ? 'on' : ''}`} d={column(p, i)} />)}</>}
          {kind === 'line' && <path className="line s1" d={path} />}
          {kind === 'line' && all.map((p, i) => p.value !== null && (on === i || all.length <= 14) && <circle key={p.key} className="dot s1" cx={sx(p, i)} cy={sy(p.value)} r={on === i ? 6 : 4} />)}
          {scatter && all.map((p, i) => <circle key={p.key} className="dot s1" cx={sx(p, i)} cy={sy(p.value2!)} r={on === i ? 8 : 6} />)}
          {labels.map((n) => <text key={n.key} className="strong" x={n.x} y={n.y}>{n.label}</text>)}
        </svg>
      )}
      {scatter && <small className="y-name muted">Vertical: {names.y}</small>}
      {current && (
        <div className="tooltip" aria-hidden style={{ left: Math.max(4, Math.min(width - 184, near - 90)), top: Math.max(0, sy(yOf(current) ?? ay.min) - (scatter ? 92 : 70)) }}>
          <small>{current.label}</small>
          {scatter ? <><b>{formatValue(current.value, fx)}</b><small>{names.x}</small><b>{formatValue(current.value2, fy)}</b><small>{names.y}</small></> : <b>{formatValue(current.value, fy)}</b>}
        </div>
      )}
      <span className="sr" aria-live="polite">{text}</span>
    </div>
  );
}

function Values({ s, c, data, label }: { s: Subject; c: Chart; data: ChartData; label: string }) {
  const [f1, f2] = formats(s, c, data);
  const two = c.type === 'scatter' && c.measure2;
  const by = s.fields.find((f) => f.name === c.by);
  return (
    <div className="scroll-x result-table" tabIndex={0} role="group" aria-label={`Valores: ${label}`}>
      <table className="sample">
        <thead><tr><th scope="col">{by?.kind === 'date' ? GRAINS[c.grain] : by?.title}</th><th scope="col" className="num">{measureName(s, c.measure)}</th>{two && <th scope="col" className="num">{measureName(s, two)}</th>}</tr></thead>
        <tbody>{(data.hidden?.all ?? data.points).map((p) => <tr key={p.key}><th scope="row">{p.label}</th><td className={p.value === null ? 'none num' : 'num'}>{formatValue(p.value, f1)}</td>{two && <td className={p.value2 === null ? 'none num' : 'num'}>{formatValue(p.value2, f2)}</td>}</tr>)}</tbody>
        {!two && <tfoot><tr><th scope="row">Total geral</th><td className="num">{formatValue(data.total, f1)}</td></tr></tfoot>}
      </table>
    </div>
  );
}

function formats(s: Subject, c: Chart, data: ChartData): [Format, Format] {
  const first = formatOf(s, c.measure, data.total);
  if (!c.measure2) return [first, {}];
  // A dispersão não calcula o total da segunda medida: a maior razão entre os pontos decide.
  const top = Math.max(...data.points.map((p) => Math.abs(p.value2 ?? 0)));
  return [first, formatOf(s, c.measure2, top)];
}

/** Desenha o gráfico pronto. Os valores ficam sempre disponíveis em tabela. */
export function ChartView({ s, c, data, title, height = 320 }: { s: Subject; c: Chart; data: ChartData; title: string; height?: number }) {
  const [table, setTable] = useState(false);
  const [f1, f2] = formats(s, c, data);
  const names = { x: measureName(s, c.measure), y: c.measure2 ? measureName(s, c.measure2) : measureName(s, c.measure) };
  const by = s.fields.find((f) => f.name === c.by);
  const inOrder = by?.kind === 'date' || by?.ordered;
  if (data.points.length === 0) return <p className="muted">Nenhuma linha atende aos filtros. Amplie o período ou escolha mais valores.</p>;
  if (c.type === 'number') return <p className="figure"><b>{formatValue(data.total, f1)}</b><span className="muted">{names.x}</span></p>;
  return (
    <div className="chart">
      {c.type === 'table' || table ? <Values s={s} c={c} data={data} label={title} />
        : c.type === 'bar' && !inOrder ? <Bars points={data.points} format={f1} label={title} />
          : <Plot kind={c.type === 'bar' ? 'column' : c.type} points={data.points} x={f1} y={c.type === 'scatter' ? f2 : f1} names={names} height={height} label={title} />}
      <div className="row between chart-foot">
        {c.type === 'scatter' ? <span /> : <small className="muted">Total geral: {formatValue(data.total, f1)}</small>}
        {c.type !== 'table' && <button className="linkish" aria-pressed={table} onClick={() => setTable(!table)}>{table ? 'Ver gráfico' : 'Ver valores em tabela'}</button>}
      </div>
    </div>
  );
}
