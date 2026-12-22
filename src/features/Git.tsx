import { ArrowLeft, Check, FilePlus, GitCommitHorizontal, Lightbulb, Minus, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { findMission, freeStart } from '../content';
import { run } from '../domain/git/commands';
import { disputes, settle } from '../domain/git/lines';
import { begin, progress, stepText, URL as REPO_URL, type MissionFile } from '../domain/git/mission';
import { colleague, erase, has, ignored, overLimit, pack, pathProblem, situation, unpack, write, type Repo } from '../domain/git/repo';
import { LEVELS } from '../domain/sql';
import { useStore } from '../store';
import { seeSolution, type Outcome } from '../store/progress';
import { CodeBlock, Confirm, Dialog, PageHead, RichText, Segmented } from '../ui/bits';
import { play } from '../ui/sound';
import { GitHubPanel } from './GitHub';
import { History } from './GitHistory';
import { GitHead } from './GitMissions';
import { useStudyTime } from './useStudyTime';

interface Entry { n: number; prompt: string; line: string; out: string; note: string; ok: boolean }
interface Session { repo: Repo; log: Entry[]; answer: string }
/** O que está em andamento em cada tela, enquanto o programa estiver aberto. */
const sessions = new Map<string, Session>();
const LOG_MAX = 100;

function useSession(key: string, fresh: () => Repo, o: { saved?: () => Repo | null; keep?: (r: Repo) => void } = {}) {
  const { notify } = useStore.getState();
  const [s, setS] = useState<Session>(() => sessions.get(key) ?? { repo: o.saved?.() ?? fresh(), log: [], answer: '' });
  const now = useRef(s);
  const [asking, setAsking] = useState<{ line: string; text: string } | null>(null);
  useStudyTime('treino-git');
  const put = (next: Session) => {
    const moved = next.repo !== now.current.repo;
    now.current = next;
    sessions.set(key, next);
    setS(next);
    if (moved) o.keep?.(next.repo);
  };
  /** Mudança feita fora do terminal. Recusa a que passaria do limite, sem apagar nada. */
  const change = (repo: Repo) => {
    const full = overLimit(repo);
    if (full && !overLimit(now.current.repo)) { notify(`${full} Para continuar, recomece o repositório.`); return; }
    put({ ...now.current, repo });
  };
  const exec = (line: string, force = false) => {
    if (line.trim() === 'clear') { put({ ...now.current, log: [] }); return; }
    const { repo, log } = now.current;
    const reply = run(repo, line, new Date(), force);
    if (reply.confirm) { setAsking({ line, text: reply.confirm }); return; }
    const entry = { n: (log.at(-1)?.n ?? 0) + 1, prompt: repo.cloned ? `vendas (${repo.head})` : '~', line, out: reply.out, note: reply.note, ok: reply.ok };
    put({ ...now.current, repo: reply.repo, log: [...log, entry].slice(-LOG_MAX) });
  };
  const dialog = asking && <Confirm title="Concluir com marcas de conflito?" text={asking.text} action="Concluir assim" onNo={() => setAsking(null)} onYes={() => { setAsking(null); exec(asking.line, true); }} />;
  /** O repositório de agora, para ações que chegam depois, como desfazer. */
  const current = () => now.current.repo;
  return { ...s, exec, change, current, dialog, setAnswer: (answer: string) => put({ ...now.current, answer }), restart: () => put({ repo: fresh(), log: [], answer: '' }) };
}
type Live = ReturnType<typeof useSession>;

// --- arquivos

function FilePanel({ live, open, setOpen }: { live: Live; open: string | null; setOpen: (path: string) => void }) {
  const { repo, exec, change } = live;
  const s = situation(repo);
  const all = [...new Set([...Object.keys(repo.files), ...Object.keys(repo.index)])].sort();
  const [name, setName] = useState<string | null>(null);
  // Um conflito novo leva direto ao arquivo dele.
  const clash = s.conflicts.find((p) => has(repo.files, p));
  useEffect(() => { if (clash) setOpen(clash); }, [clash, setOpen]);
  const path = open && has(repo.files, open) ? open : Object.keys(repo.files).sort().find((p) => !p.startsWith('.'));
  const state = (p: string): [string, string?] | null => {
    if (s.conflicts.includes(p)) return ['em conflito', 'hot'];
    const gone = !has(repo.files, p);
    const [ready, loose] = [s.staged.includes(p), s.unstaged.includes(p) || s.untracked.includes(p)];
    if (ready && loose) return ['preparado e alterado de novo'];
    if (ready) return [gone ? 'remoção preparada' : 'preparado', 'ready'];
    if (s.untracked.includes(p)) return ['novo'];
    if (loose) return [gone ? 'apagado' : 'alterado'];
    return !has(repo.index, p) && ignored(repo, p) ? ['ignorado'] : null;
  };
  const problem = name ? pathProblem(repo, name) : null;
  const text = path ? repo.files[path]! : '';
  const found = path ? disputes(text) : [];
  const theirs = repo.merging?.source ?? '';
  return (
    <section className="panel git-files" aria-label="Arquivos">
      <div className="file-list">
        <ul>{all.map((p) => {
          const st = state(p);
          const loose = s.unstaged.includes(p) || s.untracked.includes(p) || s.conflicts.includes(p);
          return (
            <li key={p}>
              <button aria-pressed={p === path} disabled={!has(repo.files, p)} onClick={() => setOpen(p)}><code title={p}>{p}</code>{st && <small className={st[1]}>{st[0]}</small>}</button>
              {loose && <button className="icon-btn" aria-label={`Preparar ${p}`} title={`git add ${p}`} onClick={() => exec(`git add ${p}`)}><Plus size={18} /></button>}
              {!loose && s.staged.includes(p) && !repo.merging && <button className="icon-btn" aria-label={`Tirar ${p} do preparo`} title={`git restore --staged ${p}`} onClick={() => exec(`git restore --staged ${p}`)}><Minus size={18} /></button>}
            </li>
          );
        })}</ul>
        <button className="btn ghost small" onClick={() => setName('')}><FilePlus size={17} aria-hidden /> Novo arquivo</button>
      </div>
      <div className="file-edit">
        {path ? (
          <>
            <header><code>{path}</code><button className="icon-btn" aria-label={`Apagar ${path}`} title="Apagar arquivo" onClick={() => { const before = repo.files[path]!; change(erase(repo, path)); useStore.getState().notify(`${path} apagado da pasta.`, { label: 'Desfazer', run: () => change(write(live.current(), path, before)) }); }}><Trash2 size={18} /></button></header>
            {found.map((d, i) => (
              <div className="dispute" key={`${i}-${d.line}`} role="group" aria-label={`Conflito ${i + 1} de ${found.length}`}>
                <strong>{found.length > 1 ? `Conflito ${i + 1} de ${found.length}, na linha ${d.line}` : `Conflito na linha ${d.line}`}</strong>
                <div><small>Na {repo.head}, onde você está</small><pre>{d.ours.join('') || '(trecho apagado)'}</pre></div>
                <div><small>{repo.merging?.kind === 'revert' ? 'Como era antes do commit desfeito' : `Em ${theirs || d.label}`}</small><pre>{d.theirs.join('') || '(trecho apagado)'}</pre></div>
                <div className="row wrap">
                  <button className="btn ghost small" onClick={() => change(write(repo, path, settle(text, d, 'ours')))}>Ficar com a primeira</button>
                  <button className="btn ghost small" onClick={() => change(write(repo, path, settle(text, d, 'theirs')))}>Ficar com a segunda</button>
                  <button className="btn ghost small" onClick={() => change(write(repo, path, settle(text, d, 'both')))}>Manter as duas</button>
                </div>
                <p className="muted">Ou escreva no texto a versão que vale e apague as três marcas.</p>
              </div>
            ))}
            {s.conflicts.includes(path) && found.length === 0 && <p className="notice">Sem marcas de conflito. Confira o texto e prepare o arquivo com <code>git add {path}</code>.</p>}
            <textarea aria-label={`Conteúdo de ${path}`} wrap="off" spellCheck={false} value={text.replace(/\n$/, '')} onChange={(e) => change(write(repo, path, e.target.value && `${e.target.value}\n`))} />
            <p className="muted">O texto é salvo na pasta enquanto você escreve. O Git só o guarda no commit.</p>
          </>
        ) : <p className="muted">A pasta não tem arquivos.</p>}
      </div>
      {name !== null && (
        <Dialog title="Novo arquivo" onClose={() => setName(null)}>
          <form onSubmit={(e) => { e.preventDefault(); if (problem || !name) return; change(write(repo, name, '')); setOpen(name); setName(null); }}>
            <label>Nome<input autoFocus maxLength={80} value={name} placeholder="dados/metas.csv" onChange={(e) => setName(e.target.value.trimStart())} /></label>
            {problem && <div role="status"><RichText text={problem} /></div>}
            <div className="row end"><button type="button" className="btn ghost" onClick={() => setName(null)}>Cancelar</button><button className="btn" disabled={!name || problem !== null}>Criar</button></div>
          </form>
        </Dialog>
      )}
    </section>
  );
}

// --- terminal e botões

function Terminal({ live }: { live: Live }) {
  const { repo, log, exec } = live;
  const [text, setText] = useState('');
  const [back, setBack] = useState(0);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => { const l = list.current!; l.scrollTop = l.scrollHeight; }, [log]);
  const typed = log.map((e) => e.line);
  const recall = (n: number) => { const to = Math.max(0, Math.min(typed.length, n)); setBack(to); setText(to ? typed.at(-to)! : ''); };
  const send = (e: FormEvent) => { e.preventDefault(); if (!text.trim()) return; exec(text); setText(''); setBack(0); };
  return (
    <section className="terminal" aria-label="Terminal">
      <ol ref={list} role="log" tabIndex={0} aria-label="Comandos e respostas">
        {log.length === 0 && <li><div><RichText text={repo.cloned ? 'Edite um arquivo e digite `git status` para ver o que o Git percebeu. `git help` mostra os comandos deste treino.' : `A pasta está vazia. Comece copiando o repositório: \`git clone ${REPO_URL}\`.`} /></div></li>}
        {log.map((e) => (
          <li key={e.n} className={e.ok ? undefined : 'no'}>
            <p className="cmd"><span>{e.prompt} $</span> {e.line}</p>
            {e.out && <pre>{e.out}</pre>}
            {e.note && <div><RichText text={e.note} /></div>}
          </li>
        ))}
      </ol>
      <form onSubmit={send}>
        <span aria-hidden>{repo.cloned ? `vendas (${repo.head})` : '~'} $</span>
        <input aria-label="Comando" autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="git status" value={text} onChange={(e) => { setText(e.target.value); setBack(0); }}
          onKeyDown={(e) => { if (e.key === 'ArrowUp') { e.preventDefault(); recall(back + 1); } else if (e.key === 'ArrowDown') { e.preventDefault(); recall(back - 1); } }} />
      </form>
    </section>
  );
}

const quote = (t: string) => (t.includes('"') ? `'${t.replace(/'/g, '’')}'` : `"${t}"`);
type Asking = 'commit' | 'create' | 'switch' | 'merge';

function Actions({ live }: { live: Live }) {
  const { repo, exec } = live;
  const [asking, setAsking] = useState<Asking | null>(null);
  const [value, setValue] = useState('');
  const m = repo.merging;
  const others = Object.keys(repo.branches).filter((b) => b !== repo.head);
  const far = Object.keys(repo.tracking).filter((b) => !has(repo.branches, b));
  const options = asking === 'merge' ? [...others, ...Object.keys(repo.tracking).map((b) => `origin/${b}`)] : [...others, ...far];
  const ask = (a: Asking) => { setValue(a === 'commit' ? m?.message.split('\n')[0] ?? '' : ''); setAsking(a); };
  const command = { commit: `git commit -m ${quote(value.trim())}`, create: `git switch -c ${value.trim()}`, switch: `git switch ${value || options[0]}`, merge: `git merge ${value || options[0]}` };
  const title = { commit: m ? 'Concluir a junção' : 'Fazer um commit', create: 'Criar uma branch', switch: 'Trocar de branch', merge: `Trazer outra branch para a ${repo.head}` };
  if (!repo.cloned) return <div className="row wrap"><button className="btn small" onClick={() => exec(`git clone ${REPO_URL}`)}>Clonar o repositório</button></div>;
  const list = asking === 'switch' || asking === 'merge';
  return (
    <div className="row wrap" role="group" aria-label="Ações do Git">
      <button className="btn ghost small" title="git add ." onClick={() => exec('git add .')}>Preparar tudo</button>
      <button className="btn small" onClick={() => ask('commit')}><GitCommitHorizontal size={17} aria-hidden /> {m ? 'Concluir' : 'Commit'}</button>
      {m ? <button className="btn ghost small" onClick={() => exec(`git ${m.kind} --abort`)}>Desistir da junção</button> : (
        <>
          <button className="btn ghost small" onClick={() => ask('create')}>Nova branch</button>
          <button className="btn ghost small" disabled={others.length + far.length === 0} onClick={() => ask('switch')}>Trocar de branch</button>
          <button className="btn ghost small" onClick={() => ask('merge')}>Merge</button>
        </>
      )}
      <button className="btn ghost small" title="git fetch" onClick={() => exec('git fetch')}>Buscar</button>
      <button className="btn ghost small" title="git pull" onClick={() => exec('git pull')}>Trazer</button>
      <button className="btn ghost small" title="git push" onClick={() => exec(repo.upstream.includes(repo.head) ? 'git push' : `git push -u origin ${repo.head}`)}>Enviar</button>
      {asking && (
        <Dialog title={title[asking]} onClose={() => setAsking(null)}>
          <form onSubmit={(e) => { e.preventDefault(); setAsking(null); exec(command[asking]); }}>
            {list ? <label>Branch<select autoFocus value={value || options[0]} onChange={(e) => setValue(e.target.value)}>{options.map((b) => <option key={b}>{b}</option>)}</select></label>
              : <label>{asking === 'commit' ? 'Mensagem' : 'Nome'}<input autoFocus maxLength={asking === 'commit' ? 100 : 40} value={value} placeholder={asking === 'commit' ? 'O que mudou e por quê' : 'corrige-frete'} onChange={(e) => setValue(e.target.value)} /></label>}
            {(list || value.trim()) && <div><small className="muted">O comando equivalente</small><CodeBlock code={command[asking]} /></div>}
            <div className="row end"><button type="button" className="btn ghost" onClick={() => setAsking(null)}>Cancelar</button><button className="btn" disabled={!list && !value.trim()}>Executar</button></div>
          </form>
        </Dialog>
      )}
    </div>
  );
}

function Workspace({ live, mission, side, onVisit }: { live: Live; mission?: MissionFile; side?: ReactNode; onVisit?: () => void }) {
  const [tab, setTab] = useState<'pc' | 'hub'>('pc');
  const [again, setAgain] = useState(false);
  const { repo } = live;
  const [open, setOpen] = useState<string | null>(null);
  const pulls = repo.remote.pulls.filter((p) => p.state === 'open').length;
  return (
    <>
      <div className="git-bar">
        <Segmented label="Lugar" value={tab} options={[{ value: 'pc', label: 'No seu computador' }, { value: 'hub', label: pulls ? `GitHub simulado (${pulls})` : 'GitHub simulado' }]} onChange={setTab} />
        <button className="btn ghost small" onClick={() => setAgain(true)}><RotateCcw size={17} aria-hidden /> Recomeçar</button>
      </div>
      <div className="git-lab">
        <div className="git-main">
          {tab === 'pc' ? <>{repo.cloned && <FilePanel live={live} open={open} setOpen={setOpen} />}<Actions live={live} /><Terminal live={live} /></>
            : <GitHubPanel repo={repo} mission={mission} onChange={live.change} onVisit={onVisit} />}
        </div>
        <div className="git-side">{repo.cloned && <History repo={repo} />}{side}</div>
      </div>
      {again && <Confirm title="Recomeçar o repositório?" text="Arquivos, commits e pull requests deste treino voltam ao começo. As missões já resolvidas continuam resolvidas." action="Recomeçar" onNo={() => setAgain(false)} onYes={() => { setAgain(false); live.restart(); }} />}
      {live.dialog}
    </>
  );
}

export function GitPage() {
  const { update, notify } = useStore.getState();
  const live = useSession('livre', () => begin(freeStart.start, new Date()), {
    saved: () => { const { repo } = useStore.getState().data; return repo && unpack(repo); },
    keep: (r) => update((d) => ({ ...d, repo: pack(r) })),
  });
  const visit = () => {
    const { repo } = live;
    const c = freeStart.visits[repo.visits % freeStart.visits.length]!;
    live.change({ ...colleague(repo, c, new Date()), visits: repo.visits + 1 });
    notify(`${c.author} enviou "${c.message}".`);
  };
  return (
    <main className="page wide">
      <GitHead page="git" />
      <Workspace live={live} onVisit={visit} />
    </main>
  );
}

export function GitMissionPage({ id }: { id: string }) {
  const { data, go, update, finish } = useStore();
  const { mission: m, next } = findMission(id)!;
  const live = useSession(id, () => begin(m.start, new Date()));
  const [hints, setHints] = useState(0);
  const [asking, setAsking] = useState(false);
  const [solution, setSolution] = useState(false);
  const [checked, setVerdict] = useState<{ met: boolean[]; repo: Repo; answer: string; outcome?: Outcome } | null>(null);
  // Mudou alguma coisa depois de conferir: o resultado antigo já não vale.
  const verdict = checked?.repo === live.repo && checked.answer === live.answer ? checked : null;
  const box = useRef<HTMLElement>(null);
  useEffect(() => { if (checked) box.current?.scrollIntoView({ block: 'nearest' }); }, [checked]);
  const state = data.solved[id];
  const level = LEVELS[m.level - 1]!;
  const q = m.question;
  // Ordem fixa e sem a certa sempre em primeiro.
  const options = q ? [...q.wrong, q.correct].sort((a, b) => a.localeCompare(b, 'pt-BR')) : [];
  const check = () => {
    const met = progress(live.repo, m, live.answer === q?.correct);
    const ok = met.every(Boolean);
    if (data.settings.sound) play(ok ? 'right' : 'wrong');
    setVerdict({ met, repo: live.repo, answer: live.answer, outcome: ok ? finish({ kind: 'solve', id, xp: level.xp }) : undefined });
  };
  const reveal = () => { update((d) => seeSolution(d, id)); setAsking(false); setSolution(true); };
  const won = verdict?.outcome;
  return (
    <main className="page wide">
      <button className="back" onClick={() => go({ page: 'missoes-git' })}><ArrowLeft size={18} aria-hidden /> Missões de Git</button>
      <PageHead title={m.title} sub={`${level.title} · ${state?.at ? (state.seen ? 'praticada' : 'resolvida') : state ? 'solução vista, sem XP' : `${level.xp} XP`}`} />
      <section className="panel ask">
        <RichText text={m.ask} />
        <h3>Para concluir</h3>
        <ul className="goals-list">{m.goals.map((g, i) => <li key={g.text}>{verdict ? verdict.met[i] ? <><Check size={17} aria-hidden /><span className="sr">Cumprido: </span></> : <><X size={17} aria-hidden /><span className="sr">Falta: </span></> : <span aria-hidden>•</span>}<span>{g.text}</span></li>)}</ul>
        {q && <fieldset><legend>{q.ask}</legend>{options.map((o) => <label className="pick" key={o}><input type="radio" name="pergunta" checked={live.answer === o} onChange={() => live.setAnswer(o)} />{o}</label>)}</fieldset>}
        <div className="row wrap"><button className="btn" onClick={check}><Check size={18} aria-hidden /> Conferir</button></div>
        {verdict && (
          <section ref={box} className={`verdict ${won ? 'ok' : 'bad'}`} role="status">
            <span className="badge">{won ? <Check aria-hidden /> : <X aria-hidden />}</span>
            <div>
              <strong>{won ? `Certo!${won.xp > 0 ? ` +${won.xp} XP` : ''}` : `Ainda não. ${verdict.met.filter(Boolean).length} de ${verdict.met.length} objetivos cumpridos.`}</strong>
              {won ? <><RichText text={m.why} />{q && <RichText text={q.why} />}</> : <RichText text={`Falta:\n\n${m.goals.filter((_, i) => !verdict.met[i]).map((g) => `- ${g.text}`).join('\n')}`} />}
              {won?.xp === 0 && <p>{state?.seen ? 'Como a solução foi vista antes, esta missão não dá XP. O dia conta como ativo.' : 'Você já tinha resolvido esta missão. O dia conta como ativo.'}</p>}
              {won && won.achievements.length > 0 && <p>Nova conquista! Veja no seu perfil.</p>}
            </div>
            {won && <button className="btn good" onClick={() => go(next ? { page: 'missao-git', id: next.id } : { page: 'missoes-git' })}>{next ? 'Próxima missão' : 'Ver missões'}</button>}
          </section>
        )}
      </section>
      <Workspace live={live} mission={m} side={(
        <aside className="panel" aria-label="Ajuda">
          <h2>Ajuda</h2>
          {hints > 0 && <ol className="hints">{m.hints.slice(0, hints).map((h) => <li key={h}><RichText text={h} /></li>)}</ol>}
          {hints < m.hints.length && <button className="btn ghost small" onClick={() => setHints(hints + 1)}><Lightbulb size={17} aria-hidden /> Ver dica {hints + 1} de {m.hints.length}</button>}
          {!solution && <button className="btn ghost small" onClick={() => (state ? setSolution(true) : setAsking(true))}>Ver solução</button>}
          {solution && <div className="solution"><h3>Uma solução possível</h3><ol className="hints">{m.solution.map((s, i) => <li key={i}><CodeBlock code={stepText(s.do)} /><RichText text={s.why} /></li>)}</ol></div>}
        </aside>
      )} />
      {asking && <Confirm title="Ver a solução?" text="Você ainda pode fazer a missão, mas ela não dará XP e ficará marcada como praticada." action="Mostrar" onYes={reveal} onNo={() => setAsking(false)} />}
    </main>
  );
}
