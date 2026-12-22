import { Code2 } from 'lucide-react';
import { useMemo } from 'react';
import { findExercise } from '../content';
import { shuffle } from '../domain/exercise';
import { intervalText, isDue } from '../domain/srs';
import { useStore } from '../store';
import { PageHead } from '../ui/bits';
import { Mark } from '../ui/Brand';
import { BaseList } from './Bases';
import { dueKeys } from './Home';
import { PracticeList } from './Practice';
import { Session } from './Session';
import { GitList } from './GitMissions';
import { ChartList } from './ChartLists';
import { SqlList } from './SqlChallenges';

const LIMIT = 15;

export function ReviewPage() {
  const { data, go } = useStore();
  const now = new Date();
  const seen = Object.keys(data.memory).filter(findExercise);
  const due = dueKeys(data, now);
  const cards = data.cards.filter((c) => isDue(c.memory, now)).length;
  const next = seen.map((k) => data.memory[k]!).sort((a, b) => a.dueAt.localeCompare(b.dueAt))[0];
  return (
    <main className="page">
      <PageHead title="Treinos" sub="Revise na hora certa e pratique com exercícios que mudam. A agenda acompanha sua memória: o que você erra volta logo, o que você sabe demora mais." />
      <section className="panel review-panel">
        <Mark size={104} />
        <div>
          {seen.length === 0 ? (
            <><h2>Ainda não há o que revisar</h2><p>Conclua uma lição e os exercícios dela entram na agenda.</p><button className="btn" onClick={() => go({ page: 'trilhas' })}>Ver trilhas</button></>
          ) : due.length > 0 ? (
            <><h2>{due.length === 1 ? '1 exercício no ponto' : `${due.length} exercícios no ponto`}</h2><p>{due.length > LIMIT ? `Esta sessão traz os ${LIMIT} mais atrasados.` : 'Uma sessão resolve tudo.'} Concluir recupera um ponto de energia.</p><button className="btn" onClick={() => go({ page: 'sessao-revisao' })}>Começar revisão</button></>
          ) : (
            <><h2>Tudo em dia</h2><p>A próxima revisão vence em {intervalText(next!, now)}. Se quiser, treine com o que você já viu.</p><button className="btn" onClick={() => go({ page: 'sessao-revisao', free: true })}>Treino livre</button></>
          )}
        </div>
      </section>
      <PracticeList />
      <SqlList />
      <ChartList />
      <GitList />
      <section><h2>Praticar Python</h2>
        <p className="muted">Escreva Python de verdade, com pandas e gráficos, sem instalar nada.</p>
        <ul className="list lab-list py-list"><li><button className="list-main" onClick={() => go({ page: 'python' })}><Code2 size={26} aria-hidden /><span><b>Primeira célula</b><small>Prévia do notebook</small></span></button></li></ul>
      </section>
      <BaseList />
      <section className="panel row between"><div><h2>Cartões</h2><p>{cards === 0 ? 'Nenhum cartão vencido agora.' : `${cards} ${cards === 1 ? 'cartão espera' : 'cartões esperam'} por você.`}</p></div>
        <button className="btn ghost" onClick={() => go(cards ? { page: 'estudar', id: null } : { page: 'cartoes' })}>{cards ? 'Estudar cartões' : 'Abrir baralhos'}</button></section>
    </main>
  );
}

export function ReviewSession({ free }: { free?: boolean }) {
  const { go } = useStore.getState();
  // Fixa a lista ao entrar: responder muda a agenda, mas não a sessão em andamento.
  const keys = useMemo(() => {
    const { data } = useStore.getState();
    return free ? shuffle(Object.keys(data.memory).filter(findExercise)).slice(0, LIMIT) : shuffle(dueKeys(data, new Date()).slice(0, LIMIT));
  }, [free]);
  return <Session keys={keys} study="revisao" title="Revisão concluída" spendsEnergy={false} onExit={() => go({ page: 'revisar' })} toFinish={(first) => ({ kind: 'review', first })} />;
}
