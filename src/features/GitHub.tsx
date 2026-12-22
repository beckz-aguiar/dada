import { Check, CircleDot, GitMerge, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { patch } from '../domain/git/lines';
import { approved, type MissionFile } from '../domain/git/mission';
import { changed, mergePull, openPull, pullable, pullView, type Files, type Pull, type Repo } from '../domain/git/repo';
import { RichText } from '../ui/bits';

function Changes({ before, after }: { before: Files; after: Files }) {
  const sign = { head: '', same: ' ', add: '+', del: '-' };
  return changed(before, after).map((p) => (
    <div className="patch" key={p}>
      <h4>{p}{before[p] === undefined ? ' (novo)' : after[p] === undefined ? ' (apagado)' : ''}</h4>
      <pre tabIndex={0} aria-label={`Diferenças em ${p}`}>{patch(before[p] ?? '', after[p] ?? '').map((l, i) => <span key={i} className={l.kind}>{sign[l.kind]}{l.text}</span>)}</pre>
    </div>
  ));
}

function PullView({ repo, pull, mission, onMerge }: { repo: Repo; pull: Pull; mission?: MissionFile; onMerge: () => void }) {
  const v = pullView(repo, pull);
  const ok = approved(repo, mission ?? {}, pull);
  const review = mission?.review;
  const open = pull.state === 'open';
  return (
    <article className="pull" aria-label={`Pull request ${pull.n}`}>
      <header><h3>#{pull.n} {pull.title}</h3><em className={open ? 'state' : 'state done'}>{open ? <><CircleDot size={16} aria-hidden /> Aberto</> : <><GitMerge size={16} aria-hidden /> Juntado</>}</em></header>
      <p className="muted">De <code>{pull.from}</code> para <code>{pull.to}</code>, com {v.commits.length} {v.commits.length === 1 ? 'commit' : 'commits'}: {v.commits.map((c) => c.message.split('\n')[0]).join('; ')}.</p>
      {pull.body && <RichText text={pull.body} />}
      <Changes before={v.before} after={v.after} />
      {review && <div className={ok ? 'comment ok' : 'comment'} role="status"><strong>{review.author} {ok ? 'aprovou' : 'pediu uma mudança'}</strong><RichText text={ok ? review.ok : review.text} /></div>}
      {open && v.conflicts.length > 0 && <div className="comment"><strong>Há conflito com a {pull.to}</strong><RichText text={`O mesmo trecho mudou dos dois lados em ${v.conflicts.map((c) => `\`${c}\``).join(', ')}. Na sua branch, traga a principal com \`git pull origin ${pull.to}\`, resolva o conflito e envie de novo.`} /></div>}
      {open && <button className="btn good" disabled={!ok || v.conflicts.length > 0} onClick={onMerge}><GitMerge size={18} aria-hidden /> Fazer o merge</button>}
      {!open && <RichText text={`A \`${pull.to}\` do remoto recebeu a mudança. No seu computador, ela chega com \`git switch ${pull.to}\` e \`git pull\`.`} />}
    </article>
  );
}

/** O lado do remoto. Mostra o que está nele de fato, mesmo o que a pessoa ainda não buscou. */
export function GitHubPanel({ repo, mission, onChange, onVisit }: { repo: Repo; mission?: MissionFile; onChange: (r: Repo) => void; onVisit?: () => void }) {
  const free = pullable(repo);
  const [from, setFrom] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const chosen = free.includes(from) ? from : free[0];
  const merge = (n: number) => { const next = mergePull(repo, n, new Date()); if (next) onChange(next); };
  return (
    <div className="panel git-hub">
      <p className="notice">Este é um GitHub simulado. Nada aqui está na internet, e nenhuma conta é usada.</p>
      <section aria-label="Branches no remoto"><h2>Branches no remoto</h2>
        <ul className="hub-branches">{Object.entries(repo.remote.branches).map(([b, id]) => <li key={b}><code>{b}</code><span className="muted">{repo.remote.protected.includes(b) && 'protegida · '}{repo.commits[id]!.message.split('\n')[0]}, por {repo.commits[id]!.author}</span></li>)}</ul>
        {onVisit && <><button className="btn ghost small" onClick={onVisit}><UserPlus size={17} aria-hidden /> Um colega envia uma mudança</button><p className="muted">Use para praticar o <code>git fetch</code>, o <code>git pull</code> e o envio recusado.</p></>}
      </section>
      <section aria-label="Pull requests"><h2>Pull requests</h2>
        {[...repo.remote.pulls].reverse().map((p) => <PullView key={p.n} repo={repo} pull={p} mission={mission} onMerge={() => merge(p.n)} />)}
        {chosen ? (
          <form className="pull" onSubmit={(e) => { e.preventDefault(); onChange(openPull(repo, { from: chosen, to: 'main', title: title.trim(), body: body.trim() })); setTitle(''); setBody(''); }}>
            <h3>Abrir um pull request</h3>
            <label>Branch<select value={chosen} onChange={(e) => setFrom(e.target.value)}>{free.map((b) => <option key={b}>{b}</option>)}</select></label>
            <label>Título<input maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="O que muda" /></label>
            <label>Motivo<textarea rows={3} maxLength={1000} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Por que a mudança é necessária" /></label>
            <button className="btn" disabled={!title.trim()}><Check size={18} aria-hidden /> Abrir pull request</button>
          </form>
        ) : repo.remote.pulls.every((p) => p.state === 'merged') && <p className="muted">Para abrir um pull request, envie uma branch com commits que a main ainda não tem.</p>}
      </section>
    </div>
  );
}
