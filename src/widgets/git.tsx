import { useState } from 'react';
import { Readout } from '../ui/bits';

type Branch = 'main' | 'ideia';
interface Commit { n: number; branch: Branch; parents: number[] }
interface Repo { commits: Commit[]; tips: Partial<Record<Branch, number>>; head: Branch; log: string; text: string }

const START: Repo = {
  commits: [{ n: 0, branch: 'main', parents: [] }],
  tips: { main: 0 },
  head: 'main',
  log: 'git init',
  text: 'O repositório tem um commit na main. Faça outro ou crie uma branch.',
};
const MAX = 9;

export function GitSim() {
  const [r, setR] = useState(START);
  const last = r.commits.length;
  const full = last >= MAX;
  const main = r.tips.main!;
  const idea = r.tips.ideia;
  /** Há commit na ideia que a main ainda não recebeu. */
  const pending = idea !== undefined && r.commits[idea]!.branch === 'ideia' && !r.commits.some((c) => c.branch === 'main' && c.parents.includes(idea));

  const commit = () => setR({
    ...r,
    commits: [...r.commits, { n: last, branch: r.head, parents: [r.tips[r.head]!] }],
    tips: { ...r.tips, [r.head]: last },
    log: 'git commit -m "nova mudança"',
    text: `O commit C${last} aponta para C${r.tips[r.head]}, e a branch ${r.head} avançou para ele. A outra linha não mudou.`,
  });
  const branch = () => setR({ ...r, tips: { ...r.tips, ideia: main }, head: 'ideia', log: 'git switch -c ideia', text: `A branch ideia aponta para o mesmo commit da main, C${main}. Nada foi copiado.` });
  const swap = () => {
    const head = r.head === 'main' ? 'ideia' : 'main';
    setR({ ...r, head, log: `git switch ${head}`, text: `Agora os próximos commits entram na ${head}. Os arquivos da pasta mudam para refletir essa branch.` });
  };
  const merge = () => setR({
    ...r,
    commits: [...r.commits, { n: last, branch: 'main', parents: [main, idea!] }],
    tips: { ...r.tips, main: last },
    log: 'git merge --no-ff ideia',
    text: `C${last} é um commit de merge: tem dois pais, C${main} e C${idea}. A main recebeu o trabalho da ideia.`,
  });

  const x = (n: number) => 34 + n * 54;
  const y = (b: Branch) => (b === 'main' ? 50 : 120);
  return (
    <>
      <svg className="plot" viewBox="0 0 520 165" role="img" aria-label={`${last} commits. Branch atual: ${r.head}`}>
        {r.commits.flatMap((c) => c.parents.map((p) => {
          const from = r.commits[p]!;
          return <path key={`${p}-${c.n}`} className={`line ${c.branch === 'ideia' || from.branch === 'ideia' ? 's2' : 's1'}`} d={`M${x(p)} ${y(from.branch)}C${x(p) + 28} ${y(from.branch)} ${x(c.n) - 28} ${y(c.branch)} ${x(c.n)} ${y(c.branch)}`} />;
        }))}
        {r.commits.map((c) => <g key={c.n}><circle className={`commit ${c.branch === 'main' ? 's1' : 's2'}`} cx={x(c.n)} cy={y(c.branch)} r={15} /><text className="strong" x={x(c.n)} y={y(c.branch) + 4} textAnchor="middle">C{c.n}</text></g>)}
        <text className="strong" x={Math.max(48, x(main))} y={22} textAnchor="middle">main{r.head === 'main' && ' (você)'}</text>
        {idea !== undefined && <text className="strong" x={Math.max(48, x(idea))} y={r.commits[idea]!.branch === 'main' ? 86 : 154} textAnchor="middle">ideia{r.head === 'ideia' && ' (você)'}</text>}
      </svg>
      <div className="row wrap">
        <button className="btn small" disabled={full} onClick={commit}>Commit</button>
        <button className="btn small" disabled={idea !== undefined} onClick={branch}>Criar branch</button>
        <button className="btn small" disabled={idea === undefined} onClick={swap}>Trocar de branch</button>
        <button className="btn small" disabled={r.head !== 'main' || !pending || full} onClick={merge}>Merge da ideia</button>
        <button className="btn ghost small" onClick={() => setR(START)}>Recomeçar</button>
      </div>
      <Readout><code>{r.log}</code> {r.text}{full && ' O desenho chegou ao limite, recomece para tentar outro caminho.'}{pending && r.head === 'ideia' && ' Para fazer o merge, volte para a main.'}</Readout>
    </>
  );
}
