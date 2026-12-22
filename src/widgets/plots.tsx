import { useState } from 'react';
import { Readout, Segmented, Slider } from '../ui/bits';
import { evalPoly, fitLine, fitPoly, mean, median, mse, num, TEST, TRAIN, withinNormal, type Point } from './math';

const W = 520;
const H = 240;
const scale = (d0: number, d1: number, r0: number, r1: number) => (v: number) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
const path = (pts: Point[]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
const range = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

// ---------- Regressão ----------
const HOMES: Point[] = [[40, 210], [55, 240], [62, 300], [75, 310], [88, 390], [100, 400], [115, 480], [130, 500]];
export function Regression() {
  const [a, setA] = useState(1);
  const [b, setB] = useState(250);
  const best = fitLine(HOMES);
  const err = Math.sqrt(mse(HOMES, (x) => a * x + b));
  const bestErr = Math.sqrt(mse(HOMES, (x) => best.a * x + best.b));
  const sx = scale(30, 140, 44, W - 12);
  const sy = scale(100, 600, H - 30, 10);
  const clampY = (v: number) => Math.max(0, Math.min(H - 30, sy(v)));
  return (
    <>
      <svg className="plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Preço do imóvel por área, com a reta ajustável">
        {[200, 300, 400, 500].map((v) => <g key={v}><line className="grid" x1={44} x2={W - 12} y1={sy(v)} y2={sy(v)} /><text x={38} y={sy(v) + 4} textAnchor="end">{v}</text></g>)}
        {[40, 80, 120].map((v) => <text key={v} x={sx(v)} y={H - 12} textAnchor="middle">{v} m²</text>)}
        {HOMES.map(([x, y]) => <line key={x} className="residual" x1={sx(x)} x2={sx(x)} y1={sy(y)} y2={clampY(a * x + b)} />)}
        <path className="line s2" d={path(range(30, 140, 40).map((x) => [sx(x), sy(a * x + b)] as const).filter(([, y]) => y >= 0 && y <= H - 30))} />
        {HOMES.map(([x, y]) => <circle key={x} className="dot s1" cx={sx(x)} cy={sy(y)} r={6}><title>{`${x} m², ${y} mil reais`}</title></circle>)}
      </svg>
      <p className="caption">Preço em milhares de reais por área. Dados simulados.</p>
      <div className="grid2">
        <Slider label="Inclinação" min={0} max={6} step={0.1} value={a} show={num(a, 1)} onChange={setA} />
        <Slider label="Ponto de partida" min={-50} max={400} step={5} value={b} onChange={setB} />
      </div>
      <Readout>Erro típico: <strong>{num(err)} mil reais</strong>. O menor possível com uma reta é {num(bestErr)} mil. {err < bestErr * 1.1 ? 'Você chegou lá!' : 'As linhas tracejadas são os erros que você está tentando encurtar.'}</Readout>
      <button className="btn ghost small" onClick={() => { setA(Math.round(best.a * 10) / 10); setB(Math.round(best.b / 5) * 5); }}>Mostrar a melhor reta</button>
    </>
  );
}

// ---------- Média x mediana ----------
export function Outlier() {
  const [last, setLast] = useState(6);
  const v = [2, 3, 3, 4, last];
  const sx = scale(0, 60, 24, W - 24);
  const m = mean(v);
  const md = median(v);
  return (
    <>
      <svg className="plot" viewBox={`0 0 ${W} 150`} role="img" aria-label={`Salários ${v.join(', ')}. Média ${num(m, 1)}, mediana ${num(md, 1)}`}>
        <line className="axis" x1={24} x2={W - 24} y1={90} y2={90} />
        {[0, 10, 20, 30, 40, 50, 60].map((t) => <text key={t} x={sx(t)} y={140} textAnchor="middle">{t}</text>)}
        {v.map((x, i) => <circle key={i} className={`dot ${i === 4 ? 's2' : 's1'}`} cx={sx(x)} cy={i === 2 ? 74 : 90} r={7}><title>{`${x} mil reais`}</title></circle>)}
        <path className="marker" d={`M${sx(md)} 102 l-6 11 h12 Z`} />
        <path className="marker hollow" d={`M${sx(m)} 60 l-6 -11 h12 Z`} />
        <text className="strong" x={Math.max(40, sx(m))} y={40} textAnchor="middle">média {num(m, 1)}</text>
        <text className="strong" x={Math.max(48, sx(md))} y={126} textAnchor="middle">mediana {num(md, 1)}</text>
      </svg>
      <Slider label="Salário de quem entrou (mil reais)" min={4} max={60} value={last} onChange={setLast} />
      <Readout>{m - md > 3 ? `A média diz ${num(m, 1)} mil, mas quatro das cinco pessoas ganham 4 mil ou menos. A mediana quase não se mexeu.` : 'Com valores próximos, média e mediana contam a mesma história. Arraste até o fim.'}</Readout>
    </>
  );
}

// ---------- Curva normal ----------
export function Normal() {
  const [k, setK] = useState(1);
  const [sd, setSd] = useState(8);
  const mu = 170;
  const sx = scale(130, 210, 16, W - 16);
  const sy = scale(0, 0.085, H - 34, 12);
  const pdf = (x: number) => Math.exp(-((x - mu) ** 2) / (2 * sd * sd)) / (sd * Math.sqrt(2 * Math.PI));
  const lo = mu - k * sd;
  const hi = mu + k * sd;
  const curve = (a: number, b: number) => range(a, b, 80).map((x) => [sx(x), sy(pdf(x))] as const);
  const from = Math.max(130, lo);
  const to = Math.min(210, hi);
  return (
    <>
      <svg className="plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Curva normal com a faixa escolhida destacada">
        <path className="area s1" d={`${path(curve(from, to))}L${sx(to)} ${sy(0)}L${sx(from)} ${sy(0)}Z`} />
        <path className="line s1" d={path(curve(130, 210))} />
        <line className="axis" x1={16} x2={W - 16} y1={sy(0)} y2={sy(0)} />
        {[130, 150, 170, 190, 210].map((v) => <text key={v} x={Math.min(W - 26, Math.max(26, sx(v)))} y={H - 14} textAnchor="middle">{v} cm</text>)}
      </svg>
      <div className="grid2">
        <Slider label="Faixa em desvios padrão" min={0.5} max={3} step={0.5} value={k} show={`± ${num(k, 1)}`} onChange={setK} />
        <Slider label="Desvio padrão (cm)" min={5} max={13} value={sd} onChange={setSd} />
      </div>
      <Readout><strong>{num(withinNormal(k) * 100, 1)}%</strong> das pessoas têm entre {num(lo)} e {num(hi)} cm. Mudar o desvio alarga a curva, mas a porcentagem da faixa continua a mesma.</Readout>
    </>
  );
}

// ---------- Limiar ----------
const SCORES: { s: number; real: boolean }[] = [
  [5, 0], [9, 0], [14, 0], [18, 0], [23, 0], [27, 0], [31, 1], [36, 0], [41, 0], [46, 0],
  [51, 1], [55, 0], [60, 1], [64, 0], [69, 1], [74, 1], [79, 0], [84, 1], [90, 1], [95, 1],
].map(([s, r]) => ({ s: s!, real: r === 1 }));
export function Threshold() {
  const [t, setT] = useState(50);
  const count = (alert: boolean, real: boolean) => SCORES.filter((x) => x.s >= t === alert && x.real === real).length;
  const vp = count(true, true);
  const fp = count(true, false);
  const fn = count(false, true);
  const vn = count(false, false);
  const precision = vp + fp ? vp / (vp + fp) : null;
  const recall = vp / (vp + fn);
  const sx = scale(0, 100, 20, W - 20);
  return (
    <>
      <svg className="plot" viewBox={`0 0 ${W} 130`} role="img" aria-label="Transações pela nota do modelo, com o limiar de alerta">
        <rect className="zone" x={sx(t)} y={8} width={sx(100) - sx(t)} height={84} />
        <text x={18} y={24} >sem alerta</text><text x={W - 18} y={24} textAnchor="end">alerta</text>
        {SCORES.map((x) => x.real
          ? <rect key={x.s} className="dot s2" x={sx(x.s) - 6} y={44} width={12} height={12} rx={2}><title>{`Fraude, nota ${x.s}`}</title></rect>
          : <circle key={x.s} className="dot s1" cx={sx(x.s)} cy={74} r={6}><title>{`Normal, nota ${x.s}`}</title></circle>)}
        <line className="cut" x1={sx(t)} x2={sx(t)} y1={8} y2={92} />
        {[0, 50, 100].map((v) => <text key={v} x={sx(v)} y={114} textAnchor="middle">{v}</text>)}
      </svg>
      <p className="legend"><i className="key square s2" /> fraude <i className="key s1" /> transação normal</p>
      <Slider label="Limiar de alerta" min={0} max={100} value={t} onChange={setT} />
      <div className="tables">
        <table><caption>matriz de confusão</caption><thead><tr><th /><th>Alertou</th><th>Não alertou</th></tr></thead>
          <tbody><tr><th>Era fraude</th><td>{vp} (acerto)</td><td>{fn} (escapou)</td></tr><tr><th>Era normal</th><td>{fp} (alarme falso)</td><td>{vn} (acerto)</td></tr></tbody></table>
        <dl className="stats"><div><dt>Precisão</dt><dd>{precision === null ? 'sem alertas' : `${num(precision * 100)}%`}</dd></div><div><dt>Recall</dt><dd>{num(recall * 100)}%</dd></div></dl>
      </div>
      <Readout>{t <= 30 ? 'Quase tudo gera alerta: nenhuma fraude escapa, mas muita gente é incomodada.' : t >= 80 ? 'Só alerta quando tem muita certeza: poucos alarmes falsos, várias fraudes perdidas.' : `Dos ${vp + fp} alertas, ${vp} eram fraude. Das ${vp + fn} fraudes, ${vp} foram encontradas.`}</Readout>
    </>
  );
}

// ---------- Overfitting ----------
const CURVE = range(-1, 1, 120);
const FITS = range(1, 9, 8).map((d) => {
  const w = fitPoly(TRAIN, d);
  return { d, w, train: mse(TRAIN, (x) => evalPoly(w, x)), test: mse(TEST, (x) => evalPoly(w, x)) };
});
export function Overfit() {
  const [d, setD] = useState(1);
  const fit = FITS[d - 1]!;
  const sx = scale(-1.05, 1.05, 10, W - 10);
  const sy = scale(-2.8, 2.8, H - 10, 10);
  const top = Math.max(...FITS.map((f) => Math.max(f.train, f.test)));
  const bestD = FITS.reduce((a, b) => (b.test < a.test ? b : a)).d;
  return (
    <>
      <svg className="plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Curva de grau ${d} sobre pontos de treino e de dados novos`}>
        <path className="line ink" d={path(CURVE.map((x) => [sx(x), Math.max(2, Math.min(H - 2, sy(evalPoly(fit.w, x))))] as const))} />
        {TRAIN.map(([x, y]) => <circle key={x} className="dot s1" cx={sx(x)} cy={sy(y)} r={6}><title>Treino</title></circle>)}
        {TEST.map(([x, y]) => <rect key={x} className="dot s2" x={sx(x) - 5} y={sy(y) - 5} width={10} height={10} rx={2}><title>Dado novo</title></rect>)}
      </svg>
      <p className="legend"><i className="key s1" /> treino <i className="key square s2" /> dados novos. Pontos simulados.</p>
      <Slider label="Complexidade (grau do polinômio)" min={1} max={9} value={d} onChange={setD} />
      <div className="bars">
        <span>Erro no treino</span><div><i className="s1" style={{ width: `${(fit.train / top) * 100}%` }} /></div><b>{num(fit.train, 2)}</b>
        <span>Erro em dados novos</span><div><i className="s2" style={{ width: `${(fit.test / top) * 100}%` }} /></div><b>{num(fit.test, 2)}</b>
      </div>
      <Readout>{d < bestD ? 'Simples demais: ainda erra nos dois conjuntos.' : d === bestD ? 'Este é o ponto de equilíbrio: o menor erro em dados novos.' : 'O treino continua melhorando e os dados novos pioram. O modelo está decorando o ruído.'}</Readout>
    </>
  );
}

// ---------- Escolha do gráfico ----------
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun'];
const STORES = ['Centro', 'Norte', 'Praia', 'Sul'];
const ORDERS = MES.flatMap((_, m) => STORES.flatMap((_, l) => [0, 1].map((k) => {
  const qty = 1 + ((m * 5 + l * 3 + k * 4) % 9);
  return { m, l, qty, value: Math.round(qty * (12 + l * 2) + m * 9 + ((m * 7 + l * 11 + k * 5) % 13) * 3) };
})));
type Form = 'barras' | 'linhas' | 'hist' | 'disp';
const FORM_TEXT: Record<Form, string> = {
  barras: 'Responde: qual loja vendeu mais? Esconde: se as vendas estão subindo ou caindo.',
  linhas: 'Responde: como as vendas evoluíram? Esconde: a diferença entre as lojas.',
  hist: 'Responde: qual é o tamanho típico de um pedido e quanto varia? Esconde: quando e onde aconteceu.',
  disp: 'Responde: pedidos com mais itens valem mais? Esconde: os totais.',
};
function Bars({ data }: { data: { label: string; v: number }[] }) {
  const max = Math.max(...data.map((d) => d.v)) * 1.15;
  const sy = scale(0, max, H - 34, 10);
  const step = (W - 40) / data.length;
  const w = Math.min(56, step - 2);
  return <>
    {data.map((d, i) => {
      const x = 20 + step * i + (step - w) / 2;
      return <g key={d.label}><path className="fill s1" d={`M${x} ${sy(0)}V${sy(d.v) + 4}q0 -4 4 -4h${w - 8}q4 0 4 4V${sy(0)}Z`}><title>{`${d.label}: ${num(d.v)}`}</title></path>
        <text className="strong" x={x + w / 2} y={sy(d.v) - 6} textAnchor="middle">{num(d.v)}</text><text x={x + w / 2} y={H - 14} textAnchor="middle">{d.label}</text></g>;
    })}
    <line className="axis" x1={20} x2={W - 20} y1={sy(0)} y2={sy(0)} />
  </>;
}
export function Charts() {
  const [form, setForm] = useState<Form>('barras');
  const total = (f: (o: (typeof ORDERS)[number]) => boolean) => ORDERS.filter(f).reduce((s, o) => s + o.value, 0);
  const months = MES.map((label, m) => ({ label, v: total((o) => o.m === m) }));
  const mx = scale(0, 5, 40, W - 50);
  const my = scale(0, Math.max(...months.map((x) => x.v)) * 1.15, H - 34, 10);
  const dx = scale(0, 10, 44, W - 14);
  const dy = scale(0, 260, H - 40, 10);
  return (
    <>
      <Segmented label="Forma do gráfico" value={form} onChange={setForm} options={[{ value: 'barras', label: 'Barras' }, { value: 'linhas', label: 'Linhas' }, { value: 'hist', label: 'Histograma' }, { value: 'disp', label: 'Dispersão' }]} />
      <svg className="plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={FORM_TEXT[form]}>
        {form === 'barras' && <Bars data={STORES.map((label, l) => ({ label, v: total((o) => o.l === l) })).sort((a, b) => b.v - a.v)} />}
        {form === 'hist' && <Bars data={[0, 50, 100, 150, 200].map((lo) => ({ label: `${lo} a ${lo + 49}`, v: ORDERS.filter((o) => o.value >= lo && o.value < lo + 50).length }))} />}
        {form === 'linhas' && <>
          <line className="axis" x1={20} x2={W - 20} y1={my(0)} y2={my(0)} />
          <path className="line s1" d={path(months.map((x, i) => [mx(i), my(x.v)] as const))} />
          {months.map((x, i) => <g key={x.label}><circle className="dot s1" cx={mx(i)} cy={my(x.v)} r={5}><title>{`${x.label}: ${num(x.v)}`}</title></circle><text x={mx(i)} y={H - 14} textAnchor="middle">{x.label}</text></g>)}
          <text className="strong" x={mx(0)} y={my(months[0]!.v) - 12} textAnchor="middle">{num(months[0]!.v)}</text>
          <text className="strong" x={mx(5)} y={my(months[5]!.v) - 12} textAnchor="middle">{num(months[5]!.v)}</text>
        </>}
        {form === 'disp' && <>
          {[100, 200].map((v) => <g key={v}><line className="grid" x1={44} x2={W - 14} y1={dy(v)} y2={dy(v)} /><text x={38} y={dy(v) + 4} textAnchor="end">{v}</text></g>)}
          <line className="axis" x1={44} x2={W - 14} y1={dy(0)} y2={dy(0)} />
          {[2, 4, 6, 8].map((v) => <text key={v} x={dx(v)} y={H - 20} textAnchor="middle">{v} itens</text>)}
          {ORDERS.map((o, i) => <circle key={i} className="dot s1" cx={dx(o.qty)} cy={dy(o.value)} r={5}><title>{`${o.qty} itens, ${o.value} reais`}</title></circle>)}
        </>}
      </svg>
      <p className="caption">{{ barras: 'Vendas por loja, em reais', linhas: 'Vendas por mês, em reais', hist: 'Quantidade de pedidos por faixa de valor, em reais', disp: 'Valor do pedido, em reais, por quantidade de itens' }[form]}. Dados simulados.</p>
      <Readout>{FORM_TEXT[form]}</Readout>
    </>
  );
}
