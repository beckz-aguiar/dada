import { ArrowLeft, BookHeart, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { STORY_PARTS, storyFilled, storyTitle, type Story } from '../domain/interview';
import { uid, useStore } from '../store';
import { Confirm, PageHead } from '../ui/bits';

const EXAMPLE: Omit<Story, 'id' | 'updatedAt'> = {
  title: 'O relatório que ninguém conferia',
  situation: 'No curso, meu grupo montou um painel de vendas de uma loja fictícia, e os totais mudavam a cada atualização.',
  task: 'Fiquei com a parte de descobrir por que os números não batiam antes da apresentação.',
  action: 'Comparei a contagem de pedidos antes e depois de cada junção e achei uma tabela com cadastro repetido. Tirei a repetição na origem e criei uma conferência simples de totais.',
  result: 'O painel passou a bater com a planilha original, e o grupo usou a conferência nas entregas seguintes. Aprendi a contar linhas antes de somar valores.',
};

/** Histórias escritas, para consultar ao responder. */
export function StoryNotes() {
  const stories = useStore((s) => s.data.stories);
  if (stories.length === 0) return null;
  return (
    <details className="story-notes"><summary>Consultar minhas histórias</summary>
      <ul>{stories.map((s) => <li key={s.id}><details><summary>{storyTitle(s)}</summary><StoryText story={s} /></details></li>)}</ul>
    </details>
  );
}

function StoryText({ story }: { story: Omit<Story, 'id' | 'updatedAt'> }) {
  return <dl className="story-text">{STORY_PARTS.map((p) => <div key={p.id}><dt>{p.title}</dt><dd>{story[p.id].trim() || <span className="muted">Por escrever</span>}</dd></div>)}</dl>;
}

export function StoriesPage() {
  const { data, go, update } = useStore();
  const [removing, setRemoving] = useState<Story | null>(null);
  const create = () => {
    const story: Story = { id: uid(), title: '', situation: '', task: '', action: '', result: '', updatedAt: new Date().toISOString() };
    update((d) => ({ ...d, stories: [story, ...d.stories] }));
    go({ page: 'historia', id: story.id });
  };
  return (
    <main className="page">
      <button className="back" onClick={() => go({ page: 'entrevistas' })}><ArrowLeft size={18} aria-hidden /> Entrevistas</button>
      <PageHead title="Minhas histórias" sub="Muitas perguntas começam com “conte uma vez em que…”. Escreva suas experiências uma vez e consulte-as ao treinar.">
        <button className="btn" onClick={create}><Plus size={18} aria-hidden /> Nova história</button>
      </PageHead>
      {data.stories.length > 0 && <section aria-label="Histórias escritas"><ul className="list jobs">{data.stories.map((s) => {
        const filled = storyFilled(s);
        return <li key={s.id}><button className="list-main" onClick={() => go({ page: 'historia', id: s.id })}><BookHeart size={24} aria-hidden /><span><b>{storyTitle(s)}</b><small>{filled === STORY_PARTS.length ? 'Completa' : `${filled} de ${STORY_PARTS.length} partes escritas`}</small></span></button>
          <button className="icon-btn" aria-label={`Excluir ${storyTitle(s)}`} title="Excluir" onClick={() => setRemoving(s)}><Trash2 size={18} /></button></li>;
      })}</ul></section>}
      <section className="panel story-help"><h2>Como contar</h2>
        <p>Quatro partes bastam, e a mais importante é o que <b>você</b> fez:</p>
        <ul>{STORY_PARTS.map((p) => <li key={p.id}><b>{p.title}.</b> {p.help}</li>)}</ul>
        <details open={data.stories.length === 0}><summary>Ver um exemplo</summary><p><b>{EXAMPLE.title}</b></p><StoryText story={EXAMPLE} /></details>
        <p className="muted"><b>Está começando na área?</b> Valem estudos, projetos pessoais, trabalho voluntário e outros empregos. Um atendimento que você organizou melhor também mostra como resolve problemas. Conte só o que aconteceu: quem entrevista costuma pedir detalhes.</p>
      </section>
      {removing && <Confirm title="Excluir esta história?" text={`"${storyTitle(removing)}" será apagada. Isso não pode ser desfeito.`} action="Excluir" onNo={() => setRemoving(null)} onYes={() => { update((d) => ({ ...d, stories: d.stories.filter((s) => s.id !== removing.id) })); setRemoving(null); }} />}
    </main>
  );
}

export function StoryPage({ id }: { id: string }) {
  const story = useStore((s) => s.data.stories.find((x) => x.id === id));
  const { go, update } = useStore.getState();
  // Uma história aberta e deixada em branco não fica na lista.
  useEffect(() => () => {
    const left = useStore.getState().data.stories.find((s) => s.id === id);
    if (left && !left.title.trim() && storyFilled(left) === 0) update((d) => ({ ...d, stories: d.stories.filter((s) => s.id !== id) }));
  }, [id, update]);
  if (!story) return null;
  const set = (patch: Partial<Story>) => update((d) => ({ ...d, stories: d.stories.map((s) => (s.id === id ? { ...s, ...patch, updatedAt: new Date().toISOString() } : s)) }));
  return (
    <main className="page">
      <button className="back" onClick={() => go({ page: 'historias' })}><ArrowLeft size={18} aria-hidden /> Minhas histórias</button>
      <PageHead title={storyTitle(story)} sub="O que você escreve é salvo sozinho e fica só neste computador." />
      <section className="panel story-form">
        <label>Nome da história<input autoFocus={!story.title} maxLength={80} value={story.title} onChange={(e) => set({ title: e.target.value })} placeholder="Algo que ajude você a lembrar dela" /></label>
        {STORY_PARTS.map((p) => <label key={p.id}>{p.title}<small className="muted"> {p.help}</small><textarea rows={p.id === 'action' ? 5 : 3} maxLength={4000} value={story[p.id]} onChange={(e) => set({ [p.id]: e.target.value })} /></label>)}
      </section>
      <div><button className="btn" onClick={() => go({ page: 'historias' })}>Pronto</button></div>
    </main>
  );
}
