import { ArrowLeft, GitBranch } from 'lucide-react';
import { missions } from '../content';
import { useStore } from '../store';
import { Meter, PageHead, Segmented } from '../ui/bits';
import { ChallengeLevels } from './SqlChallenges';

/** Entrada do treino de Git na aba Treinos. */
export function GitList() {
  const { data, go } = useStore();
  const done = missions.filter((m) => data.solved[m.id]?.at).length;
  return (
    <section><h2>Praticar Git e GitHub</h2>
      <p className="muted">Faça commits, resolva conflitos e abra pull requests em um repositório de mentira. Nada sai do Dada.</p>
      <ul className="list lab-list git-list"><li><button className="list-main" onClick={() => go({ page: 'missoes-git' })}><GitBranch size={26} aria-hidden /><span><b>Repositório de treino</b><small>{done} de {missions.length} missões</small><Meter value={done} max={missions.length} label="Praticar Git: missões resolvidas" /></span></button></li></ul>
    </section>
  );
}

export function GitHead({ page }: { page: 'git' | 'missoes-git' }) {
  const go = useStore((s) => s.go);
  return (
    <>
      <button className="back" onClick={() => go({ page: 'revisar' })}><ArrowLeft size={18} aria-hidden /> Treinos</button>
      <PageHead title="Git e GitHub" sub="É uma simulação: não usa internet, conta nem o Git do seu computador.">
        <Segmented label="Modo" value={page} options={[{ value: 'missoes-git', label: 'Missões' }, { value: 'git', label: 'Treino livre' }]} onChange={(p) => go({ page: p })} />
      </PageHead>
    </>
  );
}

export function GitMissionsPage() {
  const go = useStore((s) => s.go);
  return (
    <main className="page wide">
      <GitHead page="missoes-git" />
      <ChallengeLevels list={missions} onOpen={(id) => go({ page: 'missao-git', id })} />
    </main>
  );
}
