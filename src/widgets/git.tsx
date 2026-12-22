import { useState } from 'react';
import { Readout, Segmented } from '../ui/bits';
import { act, blocked, guide, MAX, SCENES, START, STEPS, type Action, type Branch, type Repo } from './git-model';

const x = (n: number) => 34 + n * 54;
const y = (b: Branch) => (b === 'main' ? 88 : 154);

/** Etiqueta da branch, presa ao commit para o qual ela aponta. */
function Tag({ r, branch }: { r: Repo; branch: Branch }) {
  const tip = r.tips[branch];
  if (tip === undefined) return null;
  const here = r.head === branch;
  const text = here ? `${branch} (você)` : branch;
  const width = here ? text.length * 7.2 + 16 : 48;
  const row = r.commits[tip]!.branch;
  const from = y(row);
  // Na linha da main, a ideia fica um andar acima: as duas podem apontar para o mesmo commit.
  const at = row === 'ideia' ? from + 38 : branch === 'main' ? from - 40 : from - 68;
  const left = Math.max(4, x(tip) - width / 2);
  return (
    <g>
      <path className="stem" d={`M${x(tip)} ${row === 'main' ? from - 16 : from + 16}V${at}`} />
      <rect className={`tag ${here ? 'on' : ''}`} x={left} y={at - 11} width={width} height={22} rx={8} />
      <text className={`tag-text ${here ? 'on' : ''}`} x={left + width / 2} y={at + 4} textAnchor="middle">{text}</text>
    </g>
  );
}

function Graph({ r }: { r: Repo }) {
  const next = r.commits.length;
  const tip = r.tips[r.head]!;
  const curve = (a: number, from: Branch, b: number, to: Branch) => `M${x(a)} ${y(from)}C${x(a) + 28} ${y(from)} ${x(b) - 28} ${y(to)} ${x(b)} ${y(to)}`;
  const label = `${next} ${next === 1 ? 'commit' : 'commits'}. main aponta para C${r.tips.main}${r.tips.ideia === undefined ? '' : `, ideia aponta para C${r.tips.ideia}`}. Você está na ${r.head}.`;
  return (
    <svg className="plot" viewBox="0 0 520 210" role="img" aria-label={label}>
      {next < MAX && <><path className="line ghost" d={curve(tip, r.commits[tip]!.branch, next, r.head)} /><circle className="commit ghost" cx={x(next)} cy={y(r.head)} r={15} /></>}
      {r.commits.flatMap((c) => c.parents.map((p) => {
        const from = r.commits[p]!;
        return <path key={`${p}-${c.n}`} className={`line ${c.branch === 'ideia' || from.branch === 'ideia' ? 's2' : 's1'}`} d={curve(p, from.branch, c.n, c.branch)} />;
      }))}
      <Tag r={r} branch="ideia" />
      <Tag r={r} branch="main" />
      {r.commits.map((c) => <g key={c.n}><circle className={`commit ${c.branch === 'main' ? 's1' : 's2'}`} cx={x(c.n)} cy={y(c.branch)} r={15} /><text className="strong" x={x(c.n)} y={y(c.branch) + 4} textAnchor="middle">C{c.n}</text></g>)}
    </svg>
  );
}

export function GitSim() {
  const [mode, setMode] = useState<'guide' | 'scenes'>('guide');
  const [scene, setScene] = useState(0);
  const [r, setR] = useState(START);
  /** Por que o último clique não teve efeito. */
  const [no, setNo] = useState<string | null>(null);
  const load = (repo: Repo) => { setR(repo); setNo(null); };
  const choose = (i: number) => { setScene(i); load(SCENES[i]!.repo); };
  const step = mode === 'guide' ? guide(r) : null;
  const stuck = step && blocked(r, step.action);
  const button = (action: Action, text: string) => {
    const why = blocked(r, action);
    return <button className={`btn small ${step?.action === action && !why ? '' : 'ghost'}`} aria-disabled={why ? true : undefined} onClick={() => { setNo(why); if (!why) setR(act(r, action)); }}>{text}</button>;
  };
  return (
    <>
      <Segmented label="Modo" value={mode} options={[{ value: 'guide', label: 'Passo a passo' }, { value: 'scenes', label: 'Cenários' }]} onChange={(m) => { setMode(m); if (m === 'guide') load(START); else choose(0); }} />
      {mode === 'guide' ? (
        <div className="git-step" role="status">
          {step && !stuck ? <><strong>Passo {step.step} de {STEPS}: {step.title}</strong><span>{step.text}</span></>
            : stuck ? <><strong>O desenho encheu</strong><span>Use Recomeçar para fazer o passo a passo.</span></>
              : <><strong>Ciclo completo!</strong><span>Continue mexendo à vontade ou abra Cenários para testar outras situações.</span></>}
        </div>
      ) : <Segmented label="Cenário" value={String(scene)} options={SCENES.map((s, i) => ({ value: String(i), label: s.title }))} onChange={(i) => choose(Number(i))} />}
      <Graph r={r} />
      <p className="git-key"><span><i className="ball" aria-hidden /> Bolinha: um commit</span><span><i className="label" aria-hidden /> Etiqueta: uma branch</span><span><i className="ball next" aria-hidden /> Tracejado: onde entra o próximo commit</span></p>
      <div className="row wrap">
        {button('branch', 'Criar a branch ideia')}
        {button('commit', `Fazer commit na ${r.head}`)}
        {button('swap', r.head === 'main' ? 'Ir para a ideia' : 'Ir para a main')}
        {button('merge', 'Juntar a ideia na main')}
        <button className="btn ghost small" onClick={() => (mode === 'guide' ? load(START) : choose(scene))}>Recomeçar</button>
      </div>
      <Readout>{no ? <><strong>Ainda não dá.</strong> {no}</> : <><code>{r.log}</code> {r.text}</>}</Readout>
    </>
  );
}
