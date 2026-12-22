import { ArrowLeft, BookHeart, BriefcaseBusiness, Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { findRole, roles, topics } from '../content';
import { findTopics, jobTitle, RATINGS, SENIORITIES, switchTopics, usualTopics, type Job, type JobDraft, type Match, type Seniority, type Topic } from '../domain/interview';
import { uid, useStore } from '../store';
import { Confirm, PageHead, Segmented } from '../ui/bits';

const day = (date: string) => { const [y, m, d] = date.split('-').map(Number); return new Date(y!, m! - 1, d).toLocaleDateString('pt-BR'); };
const about = (job: Job) => {
  const role = findRole(job.role)!;
  const count = Object.keys(job.topics).length;
  return [
    job.name.trim() && jobTitle({ ...job, name: '' }, role),
    job.company.trim(),
    job.date && `entrevista em ${day(job.date)}`,
    count === 1 ? '1 assunto' : `${count} assuntos`,
  ].filter(Boolean).join(' · ');
};

/** Entrada das entrevistas na aba Treinos. */
export function JobList() {
  const { data, go } = useStore();
  const count = data.jobs.length;
  return (
    <section><h2>Entrevistas</h2>
      <p className="muted">Conte como é a vaga e o que você já sabe, para se preparar para ela.</p>
      <ul className="list lab-list job-list"><li><button className="list-main" onClick={() => go({ page: 'entrevistas' })}><BriefcaseBusiness size={26} aria-hidden /><span><b>Minhas vagas</b><small>{count === 0 ? 'Nenhuma vaga cadastrada' : count === 1 ? '1 vaga cadastrada' : `${count} vagas cadastradas`}</small></span></button></li></ul>
    </section>
  );
}

export function JobsPage() {
  const { data, go, removeJob } = useStore();
  const [removing, setRemoving] = useState<Job | null>(null);
  const row = (j: Job) => {
    const title = jobTitle(j, findRole(j.role)!);
    return (
      <li key={j.id}><button className="list-main" onClick={() => go({ page: 'preparo', id: j.id })}><BriefcaseBusiness size={24} aria-hidden /><span><b>{title}</b><small>{about(j)}</small></span></button>
        <button className="icon-btn" aria-label={`Excluir ${title}`} title="Excluir" onClick={() => setRemoving(j)}><Trash2 size={18} /></button></li>
    );
  };
  const active = data.jobs.filter((j) => !j.archived);
  const archived = data.jobs.filter((j) => j.archived);
  return (
    <main className="page">
      <button className="back" onClick={() => go({ page: 'revisar' })}><ArrowLeft size={18} aria-hidden /> Treinos</button>
      <PageHead title="Entrevistas" sub="Cadastre a vaga e receba uma ordem de estudo para ela. Tudo fica só neste computador.">
        {data.jobs.length > 0 && <button className="btn" onClick={() => go({ page: 'vaga' })}><Plus size={18} aria-hidden /> Nova vaga</button>}
      </PageHead>
      {data.jobs.length === 0 ? (
        <section className="panel empty"><BriefcaseBusiness size={40} aria-hidden /><h2>Nenhuma vaga ainda</h2><p>Escolha o cargo e a senioridade, confira os assuntos e diga quanto você já sabe de cada um.</p><button className="btn" onClick={() => go({ page: 'vaga' })}><Plus size={18} aria-hidden /> Cadastrar vaga</button></section>
      ) : (
        <>
          {active.length > 0 && <section aria-label="Vagas cadastradas"><ul className="list jobs">{active.map(row)}</ul></section>}
          {archived.length > 0 && <section><h2>Arquivadas</h2><ul className="list jobs">{archived.map(row)}</ul></section>}
        </>
      )}
      <section><h2>Para qualquer entrevista</h2>
        <ul className="list"><li><button className="list-main" onClick={() => go({ page: 'historias' })}><BookHeart size={24} aria-hidden /><span><b>Minhas histórias</b><small>{data.stories.length === 0 ? 'Suas experiências, prontas para perguntas de comportamento' : data.stories.length === 1 ? '1 história escrita' : `${data.stories.length} histórias escritas`}</small></span></button></li></ul></section>
      {removing && <Confirm title="Excluir esta vaga?" text={`"${jobTitle(removing, findRole(removing.role)!)}" será apagada com o preparo, as simulações e as anotações dela. Suas histórias continuam. Lições, XP e tempo de estudo continuam. Isso não pode ser desfeito.`} action="Excluir" onNo={() => setRemoving(null)} onYes={() => { removeJob(removing.id); setRemoving(null); }} />}
    </main>
  );
}

/** Sugere assuntos a partir da descrição colada. O texto só existe enquanto esta parte está aberta. */
function FromDescription({ marked, onAdd }: { marked: string[]; onAdd: (ids: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [found, setFound] = useState<Match[] | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const result = useRef<HTMLDivElement>(null);
  useEffect(() => { if (found) result.current?.focus(); }, [found]);
  const close = () => { setOpen(false); setText(''); setFound(null); };
  const search = () => {
    const list = findTopics(text, topics);
    setFound(list);
    setChosen(list.map((m) => m.topic));
  };
  if (!open) return <div><button type="button" className="btn ghost small" onClick={() => setOpen(true)}>Colar a descrição da vaga</button></div>;
  return (
    <div className="panel from-description">
      {!found ? (
        <>
          <label>Descrição da vaga<textarea rows={7} autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Cole aqui o texto do anúncio" /></label>
          <p className="muted small">O Dada procura nomes de ferramentas e assuntos no próprio computador. O texto não é guardado.</p>
          <div className="row wrap"><button type="button" className="btn small" disabled={!text.trim()} onClick={search}>Procurar assuntos</button><button type="button" className="btn ghost small" onClick={close}>Cancelar</button></div>
        </>
      ) : (
        <div ref={result} tabIndex={-1} className="found">
          {found.length === 0 ? (
            <><p><b>Nenhum assunto reconhecido.</b> Marque na lista abaixo o que a vaga pede.</p><div className="row wrap"><button type="button" className="btn ghost small" onClick={() => setFound(null)}>Voltar ao texto</button><button type="button" className="btn ghost small" onClick={close}>Fechar</button></div></>
          ) : (
            <>
              <p><b>{found.length === 1 ? '1 assunto encontrado.' : `${found.length} assuntos encontrados.`}</b> Confira o trecho, porque a vaga pode citar algo sem exigir. O que já estava marcado na sua lista continua.</p>
              <ul>{found.map((m) => (
                <li key={m.topic}><label><input type="checkbox" checked={chosen.includes(m.topic)} onChange={(e) => setChosen(e.target.checked ? [...chosen, m.topic] : chosen.filter((t) => t !== m.topic))} /><span><b>{topics.find((t) => t.id === m.topic)!.title}</b>{marked.includes(m.topic) && <small className="muted"> já marcado</small>}<small className="excerpt">{m.before}<mark>{m.term}</mark>{m.after}</small></span></label></li>
              ))}</ul>
              <div className="row wrap"><button type="button" className="btn small" disabled={chosen.length === 0} onClick={() => { onAdd(chosen); close(); }}>Usar estes assuntos</button><button type="button" className="btn ghost small" onClick={close}>Cancelar</button></div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function TopicRow({ topic, on, rating, onToggle, onRate }: { topic: Topic; on: boolean; rating: number | null; onToggle: () => void; onRate: (r: number | null) => void }) {
  return (
    <li className={on ? 'on' : ''}>
      <label><input type="checkbox" checked={on} onChange={onToggle} /><span><b>{topic.title}</b><small>{topic.description}</small></span></label>
      {/* Escolher de novo a mesma opção volta para "não informado". */}
      {on && <Segmented label={`Quanto você sabe de ${topic.title}`} value={rating === null ? '' : String(rating)} options={RATINGS.map((label, i) => ({ value: String(i), label }))} onChange={(v) => onRate(Number(v) === rating ? null : Number(v))} />}
    </li>
  );
}

const blank = (): JobDraft => ({ id: uid(), role: null, seniority: null, name: '', company: '', date: null, topics: {}, skipped: [], note: '', archived: false, simulations: [], updatedAt: '' });

export function JobPage({ id, draft }: { id?: string; draft?: JobDraft }) {
  const { go, notify, saveJob } = useStore.getState();
  const [start] = useState<JobDraft>(() => draft ?? useStore.getState().data.jobs.find((j) => j.id === id) ?? blank());
  const [job, setJob] = useState(start);
  // Guarda a avaliação de um assunto desmarcado, para o caso de a pessoa marcar de novo.
  const [ratings, setRatings] = useState(start.topics);
  const isNew = !id;
  const leave = () => go(id ? { page: 'preparo', id } : { page: 'entrevistas' });

  // Sair sem salvar não perde o que foi escrito: o aviso traz de volta.
  const pending = useRef<JobDraft | null>(null);
  useEffect(() => { pending.current = draft || job !== start ? job : null; }, [job, start, draft]);
  useEffect(() => () => {
    const left = pending.current;
    if (left) notify('A vaga não foi salva.', { label: 'Voltar a ela', run: () => go({ page: 'vaga', id, draft: left }) });
  }, [go, notify, id]);

  const role = job.role === null ? undefined : findRole(job.role);
  const marked = Object.keys(job.topics);
  const usual = role && job.seniority ? usualTopics(role, job.seniority) : [];
  const withTopics = (ids: string[]): Job['topics'] => Object.fromEntries(ids.map((t) => [t, ratings[t] ?? null]));
  const setTopics = (ids: string[]) => setJob({ ...job, topics: withTopics(ids) });
  const setKind = (roleId: string | null, seniority: Seniority | null) => {
    const next = roleId && seniority ? usualTopics(findRole(roleId)!, seniority) : usual;
    setJob({ ...job, role: roleId, seniority, topics: withTopics(switchTopics(marked, usual, next)) });
  };
  const rate = (topic: string, value: number | null) => {
    setRatings({ ...ratings, [topic]: value });
    setJob({ ...job, topics: { ...job.topics, [topic]: value } });
  };
  const save = () => {
    if (!job.role || !job.seniority) return;
    pending.current = null;
    saveJob({ ...job, role: job.role, seniority: job.seniority, updatedAt: new Date().toISOString() });
    notify('Vaga salva.');
    go({ page: 'preparo', id: job.id });
  };
  // A ordem da lista não muda enquanto a pessoa marca e desmarca.
  const row = (t: Topic) => <TopicRow key={t.id} topic={t} on={t.id in job.topics} rating={job.topics[t.id] ?? null} onToggle={() => setTopics(t.id in job.topics ? marked.filter((x) => x !== t.id) : [...marked, t.id])} onRate={(r) => rate(t.id, r)} />;

  return (
    <main className="page job-form">
      <button className="back" onClick={leave}><ArrowLeft size={18} aria-hidden /> {isNew ? 'Entrevistas' : 'Preparo'}</button>
      <PageHead title={isNew ? 'Nova vaga' : 'Editar vaga'} sub="Só cargo e senioridade são necessários. O resto ajuda a deixar o preparo mais parecido com a sua entrevista." />
      <section className="panel"><h2>A vaga</h2>
        <fieldset><legend>Cargo</legend>
          <div className="role-options">{roles.map((r) => <label key={r.id}><input type="radio" name="role" checked={job.role === r.id} onChange={() => setKind(r.id, job.seniority)} /><span><b>{r.title}</b><small>{r.description}</small></span></label>)}</div>
          <p className="muted small">Seu cargo não está aqui? Escolha o mais parecido e ajuste os assuntos.</p>
        </fieldset>
        <div className="setting"><b>Senioridade</b><Segmented label="Senioridade" value={job.seniority ?? ''} options={SENIORITIES.map((s) => ({ value: s.id, label: s.title }))} onChange={(s) => setKind(job.role, s as Seniority)} /></div>
        <div className="job-optional">
          <label>Nome para esta vaga <small className="muted">opcional</small><input maxLength={60} value={job.name} onChange={(e) => setJob({ ...job, name: e.target.value })} /></label>
          <label>Empresa <small className="muted">opcional</small><input maxLength={60} value={job.company} onChange={(e) => setJob({ ...job, company: e.target.value })} /></label>
          <label>Dia da entrevista <small className="muted">opcional</small><input type="date" max="9999-12-31" value={job.date ?? ''} onChange={(e) => setJob({ ...job, date: e.target.value || null })} /></label>
        </div>
      </section>
      {role && job.seniority ? (
        <section className="panel"><h2>O que a vaga pede e o que você já sabe</h2>
          <p className="muted">Marcamos o que é comum em {role.title}, {SENIORITIES.find((s) => s.id === job.seniority)!.title}. Mude o que for diferente na sua vaga. Se não souber avaliar um assunto, deixe em branco.</p>
          <FromDescription marked={marked} onAdd={(ids) => setTopics([...new Set([...marked, ...ids])])} />
          <h3>Comuns nesse cargo</h3>
          <ul className="topics">{topics.filter((t) => usual.includes(t.id)).map(row)}</ul>
          <h3>Outros assuntos</h3>
          <ul className="topics">{topics.filter((t) => !usual.includes(t.id)).map(row)}</ul>
        </section>
      ) : <p className="muted">Escolha o cargo e a senioridade para ver os assuntos.</p>}
      <div className="row wrap job-actions">
        <button className="btn" disabled={!role || !job.seniority || marked.length === 0} onClick={save}>Salvar vaga</button>
        <button className="btn ghost" onClick={leave}>Sair sem salvar</button>
        {role && job.seniority && marked.length === 0 && <p className="muted">Marque ao menos um assunto.</p>}
      </div>
    </main>
  );
}
