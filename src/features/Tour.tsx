import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { goals, trails } from '../content';
import { useStore } from '../store';
import { nextTrail } from '../store/progress';
import { Mark } from '../ui/Brand';

export function GoalPicker() {
  const goal = useStore((s) => s.data.goal);
  const update = useStore((s) => s.update);
  return (
    <div className="goals" role="group" aria-label="Seu objetivo">
      {goals.map((g) => (
        <button key={g.id} type="button" className="option" aria-pressed={g.id === goal} onClick={() => update((d) => ({ ...d, goal: g.id === d.goal ? null : g.id }))}>
          <span><b>{g.title}</b><small>{g.description}</small></span>
        </button>
      ))}
    </div>
  );
}

const STEPS: { title: string; tabs: string[]; body: ReactNode }[] = [
  { title: 'Boas-vindas ao Dada!', tabs: [], body: <><p>Em um minuto você conhece as ferramentas. Para começar, qual é o seu objetivo? Ele só orienta as sugestões, e você pode mudar depois no Perfil.</p><GoalPicker /></> },
  { title: 'Trilhas para aprender', tabs: ['trilhas'], body: <p>Cada lição explica com um visual em que você mexe e só depois pergunta. Marque suas trilhas favoritas com a estrela e filtre as que estão em andamento.</p> },
  { title: 'Treinos para não esquecer', tabs: ['revisar'], body: <p>O que você praticou volta perto da hora em que seria esquecido. O número na aba diz quantos exercícios estão no ponto. Ali você também treina cada trilha com exercícios que mudam e pratica SQL e gráficos com dados fictícios.</p> },
  { title: 'Cartões do seu jeito', tabs: ['cartoes'], body: <p>Crie baralhos com cor, símbolo e dica, ou guarde um conceito direto da explicação de uma lição.</p> },
  { title: 'Mapas e biblioteca', tabs: ['mapas', 'biblioteca'], body: <p>Em Mapas, ligue as ideias livremente ou gere um mapa a partir de uma trilha. Na Biblioteca, encontre qualquer conceito quando a dúvida aparecer.</p> },
  { title: 'Sua evolução', tabs: ['evolucao'], body: <p>Veja o tempo de estudo, os dias ativos e os conceitos aprendidos por dia, semana ou mês, além do andamento de cada trilha.</p> },
];

export function Tour() {
  const { data, go, endTour } = useStore();
  const [at, setAt] = useState(0);
  const [spot, setSpot] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const step = STEPS[at];
  const total = STEPS.length + 1;
  const trail = nextTrail(data, trails, goals);

  useEffect(() => {
    const d = dialog.current;
    d?.showModal();
    // O diálogo foca o primeiro botão, que seria um objetivo.
    next.current?.focus();
    return () => d?.close();
  }, []);
  useLayoutEffect(() => {
    const measure = () => {
      const boxes = (STEPS[at]?.tabs ?? []).map((t) => document.querySelector(`nav [data-tab="${t}"]`)!.getBoundingClientRect());
      if (boxes.length === 0) return setSpot(null);
      const left = Math.min(...boxes.map((b) => b.left)) - 9;
      const right = Math.max(...boxes.map((b) => b.right)) + 9;
      setSpot({ left, top: 14, width: right - left, height: 48 });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [at]);

  return (
    <dialog ref={dialog} className="tour" aria-label="Conheça o Dada" onCancel={(e) => { e.preventDefault(); endTour(); }}>
      <div key={spot ? 'aba' : 'tudo'} className={spot ? 'tour-spot' : 'tour-spot whole'} style={spot ?? undefined} />
      <div className="tour-card">
        <div aria-live="polite">
          <p className="eyebrow">Passo {at + 1} de {total}</p>
          {step ? <><h2>{step.title}</h2>{step.body}</> : (
            <><h2>Por onde começar</h2><div className="row"><Mark mood="festa" size={84} /><p>{trail ? <>Nossa sugestão é a trilha <b>{trail.title}</b>. {trail.description} Todas as outras também estão abertas.</> : 'Você já concluiu todas as trilhas. Que tal uma revisão?'}</p></div></>
          )}
        </div>
        <div className="row between">
          {step ? <button className="btn ghost" onClick={endTour}>Pular</button> : <button className="btn ghost" onClick={endTour}>Explorar sem guia</button>}
          <div className="row">
            <button className="btn ghost" disabled={at === 0} onClick={() => setAt(at - 1)}>Voltar</button>
            {step ? <button ref={next} className="btn" autoFocus onClick={() => setAt(at + 1)}>Avançar</button>
              : <button className="btn" autoFocus onClick={() => { endTour(); go(trail ? { page: 'trilha', id: trail.id } : { page: 'revisar' }); }}>{trail ? `Abrir ${trail.title}` : 'Ir para Treinos'}</button>}
          </div>
        </div>
      </div>
    </dialog>
  );
}
