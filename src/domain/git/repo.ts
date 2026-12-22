// Repositório de treino: um valor imutável. Nada aqui toca em disco, rede ou relógio.
import { z } from 'zod';
import { countChanges, merge3 } from './lines';

export type Files = Readonly<Record<string, string>>;

export interface Commit { id: string; parents: string[]; message: string; author: string; at: string; files: Files }
export interface Pull { n: number; title: string; body: string; from: string; to: string; state: 'open' | 'merged'; commit?: string }
export interface Merging {
  kind: 'merge' | 'revert';
  /** Commit que está entrando. */
  theirs: string;
  /** De onde ele veio, em palavras: nome da branch ou do commit. */
  source: string;
  message: string;
  /** Arquivos ainda em conflito. */
  conflicts: string[];
  /** Arquivos que o merge mudou, para poder desistir. */
  paths: string[];
}

export interface Repo {
  url: string;
  /** Falso até a pessoa usar `git clone`. */
  cloned: boolean;
  /** Pasta de trabalho e área de preparo. */
  files: Files;
  index: Files;
  commits: Readonly<Record<string, Commit>>;
  branches: Readonly<Record<string, string>>;
  head: string;
  /** Última posição conhecida das branches do remoto: `origin/x`. */
  tracking: Readonly<Record<string, string>>;
  /** Branches locais ligadas à de mesmo nome no remoto. */
  upstream: readonly string[];
  merging: Merging | null;
  remote: { branches: Readonly<Record<string, string>>; protected: readonly string[]; pulls: readonly Pull[] };
  /** Quantas mudanças os colegas já enviaram no treino livre. */
  visits: number;
}

export const ME = 'Você';
export const LIMITS = { commits: 200, files: 20, size: 200_000 };

export const has = (o: object, key: string) => Object.hasOwn(o, key);
export const headTree = (r: Repo): Files => r.commits[r.branches[r.head]!]!.files;

/** Caminhos com conteúdo diferente, em ordem. */
export const changed = (a: Files, b: Files): string[] =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((p) => a[p] !== b[p]).sort();

export function put(files: Files, path: string, text: string | undefined): Files {
  const next = { ...files };
  if (text === undefined) delete next[path];
  else next[path] = text;
  return next;
}

function hash(text: string): string {
  let [a, b] = [0x811c9dc5, 0x1b873593];
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x5bd1e995) ^ (b >>> 13);
  }
  return ((a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0')).slice(0, 7);
}

/** O identificador sai do conteúdo, como no Git. Só de dígitos não vale: o objeto `commits` perderia a ordem. */
export function addCommit(r: Repo, c: Omit<Commit, 'id' | 'at'>, now: Date): { repo: Repo; id: string } {
  const at = now.toISOString();
  const body = JSON.stringify([c.parents, c.message, c.author, at, Object.entries(c.files).sort()]);
  let id = hash(body);
  for (let salt = 1; has(r.commits, id) || /^\d+$/.test(id); salt++) id = hash(`${salt}${body}`);
  return { id, repo: { ...r, commits: { ...r.commits, [id]: { ...c, id, at } } } };
}

/** O commit e todos os seus antepassados. */
export function reach(r: Repo, ...from: string[]): Set<string> {
  const seen = new Set<string>();
  const todo = [...from];
  while (todo.length) {
    const id = todo.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    todo.push(...r.commits[id]!.parents);
  }
  return seen;
}
export const isIn = (r: Repo, id: string, tip: string) => reach(r, tip).has(id);

/** Do mais antigo para o mais novo: um commit entra sempre depois dos pais. */
export const ordered = (r: Repo, ids: Set<string>): Commit[] => Object.values(r.commits).filter((c) => ids.has(c.id));

/** Commits de `tip` que faltam em `other`. */
export const missing = (r: Repo, tip: string, other: string): Commit[] => {
  const known = reach(r, other);
  return ordered(r, new Set([...reach(r, tip)].filter((id) => !known.has(id))));
};

export function mergeBase(r: Repo, a: string, b: string): Commit | undefined {
  const other = reach(r, b);
  return ordered(r, new Set([...reach(r, a)].filter((id) => other.has(id)))).at(-1);
}

/** Tudo o que a pessoa conhece: branches locais e remotas já buscadas. */
export const knownTips = (r: Repo): string[] => [...Object.values(r.branches), ...Object.values(r.tracking)];

export interface Merged { files: Files; conflicts: string[]; notes: string[] }

export function mergeTrees(base: Files, ours: Files, theirs: Files, label: string): Merged {
  let files = ours;
  const conflicts: string[] = [];
  const notes: string[] = [];
  for (const p of [...new Set([...changed(base, ours), ...changed(base, theirs)])].sort()) {
    const [b, o, t] = [base[p], ours[p], theirs[p]];
    if (o === t || b === t) continue;
    if (b === o) { files = put(files, p, t); continue; }
    if (o === undefined || t === undefined) {
      files = put(files, p, o ?? t);
      conflicts.push(p);
      notes.push(`CONFLICT (modify/delete): ${p} deleted in ${o === undefined ? 'HEAD' : label} and modified in ${o === undefined ? label : 'HEAD'}.  Version ${o === undefined ? label : 'HEAD'} of ${p} left in tree.`);
      continue;
    }
    const m = merge3(b ?? '', o, t, label);
    files = put(files, p, m.text);
    notes.push(`Auto-merging ${p}`);
    if (m.conflicts) {
      conflicts.push(p);
      notes.push(`CONFLICT (${b === undefined ? 'add/add' : 'content'}): Merge conflict in ${p}`);
    }
  }
  return { files, conflicts, notes };
}

/** Arquivos com mudança não guardada que `target` apagaria. */
export function blocked(r: Repo, target: Files): { local: string[]; untracked: string[] } {
  const now = headTree(r);
  const out = { local: [] as string[], untracked: [] as string[] };
  for (const p of changed(now, target)) {
    if (r.files[p] === target[p] && (r.index[p] === target[p] || r.index[p] === now[p])) continue;
    if (now[p] === undefined && r.index[p] === undefined) { if (r.files[p] !== undefined) out.untracked.push(p); }
    else if (r.files[p] !== now[p] || r.index[p] !== now[p]) out.local.push(p);
  }
  return out;
}

/** Leva pasta e preparo da árvore atual para outra, sem mexer no que não muda entre as duas. */
export function moveTo(r: Repo, target: Files): Pick<Repo, 'files' | 'index'> {
  let { files, index } = r;
  for (const p of changed(headTree(r), target)) { files = put(files, p, target[p]); index = put(index, p, target[p]); }
  return { files, index };
}

// --- .gitignore

export function globToRegExp(pattern: string): string {
  return pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]');
}
/** Aceita nome, `*.ext`, `pasta/` e caminhos. */
export function ignored(r: Repo, path: string): boolean {
  return (r.files['.gitignore'] ?? '').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#') && !l.startsWith('!')).some((l) => {
    const dir = l.endsWith('/');
    const body = l.replace(/^\/|\/$/g, '');
    const anchored = l.startsWith('/') || body.includes('/');
    return new RegExp(`${anchored ? '^' : '(^|/)'}${globToRegExp(body)}${dir ? '/' : '(/|$)'}`).test(path);
  });
}

// --- situação

export interface Situation { staged: string[]; unstaged: string[]; untracked: string[]; conflicts: string[] }
export function situation(r: Repo): Situation {
  const conflicts = r.merging?.conflicts ?? [];
  const free = (p: string) => !conflicts.includes(p);
  return {
    conflicts,
    staged: changed(headTree(r), r.index).filter(free),
    unstaged: Object.keys(r.index).filter((p) => r.files[p] !== r.index[p]).filter(free).sort(),
    untracked: Object.keys(r.files).filter((p) => !has(r.index, p) && !ignored(r, p)).filter(free).sort(),
  };
}
export const isClean = (r: Repo) => { const s = situation(r); return !r.merging && !s.staged.length && !s.unstaged.length && !s.untracked.length; };

// --- edição

const PATH = /^(?!\/)(?!.*(?:^|\/)\.{1,2}(?:\/|$))(?!.*\/\/)(?!\.git\/)[\p{L}\p{N}._/-]+(?<!\/)$/u;
export function pathProblem(r: Repo, path: string): string | null {
  if (!PATH.test(path) || path.length > 80) return 'Use letras, números, ponto, hífen ou sublinhado. A barra cria uma pasta: `dados/metas.csv`.';
  if (has(r.files, path)) return 'Já existe um arquivo com esse nome.';
  if (Object.keys(r.files).some((p) => p.startsWith(`${path}/`) || path.startsWith(`${p}/`))) return 'Um arquivo e uma pasta não podem ter o mesmo nome.';
  if (Object.keys(r.files).length >= LIMITS.files) return `O treino aceita até ${LIMITS.files} arquivos.`;
  return null;
}
/** Todo texto termina com quebra de linha, para as comparações não acusarem a última linha à toa. */
export const tidy = (text: string) => (text && !text.endsWith('\n') ? `${text}\n` : text);
export const write = (r: Repo, path: string, text: string): Repo => ({ ...r, files: put(r.files, path, tidy(text)) });
export const erase = (r: Repo, path: string): Repo => ({ ...r, files: put(r.files, path, undefined) });

// --- GitHub simulado e colegas

export interface Change { author: string; branch?: string; message: string; write?: Record<string, string>; edit?: { file: string; find: string; to: string }[]; delete?: string[] }

/** Um colega envia um commit direto ao remoto. Trecho não encontrado vira linha nova no fim do arquivo. */
export function colleague(r: Repo, c: Change, now: Date): Repo {
  const branch = c.branch ?? 'main';
  const parent = r.remote.branches[branch] ?? r.remote.branches.main!;
  let files = r.commits[parent]!.files;
  for (const [p, text] of Object.entries(c.write ?? {})) files = put(files, p, tidy(text));
  for (const e of c.edit ?? []) {
    const old = files[e.file] ?? '';
    files = put(files, e.file, tidy(old.includes(e.find) ? old.replace(e.find, () => e.to) : old + e.to));
  }
  for (const p of c.delete ?? []) files = put(files, p, undefined);
  const made = addCommit(r, { parents: [parent], message: c.message, author: c.author, files }, now);
  return { ...made.repo, remote: { ...r.remote, branches: { ...r.remote.branches, [branch]: made.id } } };
}

export function openPull(r: Repo, p: Pick<Pull, 'title' | 'body' | 'from' | 'to'>): Repo {
  return { ...r, remote: { ...r.remote, pulls: [...r.remote.pulls, { ...p, n: r.remote.pulls.length + 1, state: 'open' }] } };
}
/** Branches do remoto com commits que a principal não tem e sem pull request aberto. */
export const pullable = (r: Repo, to = 'main'): string[] =>
  Object.keys(r.remote.branches).filter((b) => b !== to && missing(r, r.remote.branches[b]!, r.remote.branches[to]!).length > 0 && !r.remote.pulls.some((p) => p.state === 'open' && p.from === b && p.to === to));

export function pullView(r: Repo, p: Pull): { commits: Commit[]; before: Files; after: Files; conflicts: string[] } {
  // Depois do merge, a comparação continua sendo entre o que havia e o que entrou.
  const [to, from] = p.commit ? r.commits[p.commit]!.parents as [string, string] : [r.remote.branches[p.to]!, r.remote.branches[p.from]!];
  const base = mergeBase(r, to, from)!.files;
  const after = r.commits[from]!.files;
  return { commits: missing(r, from, to), before: base, after, conflicts: mergeTrees(base, r.commits[to]!.files, after, p.from).conflicts };
}

/** Junta no remoto. Devolve null se houver conflito ou nada para juntar. */
export function mergePull(r: Repo, n: number, now: Date): Repo | null {
  const p = r.remote.pulls.find((x) => x.n === n && x.state === 'open');
  if (!p) return null;
  const [to, from] = [r.remote.branches[p.to]!, r.remote.branches[p.from]!];
  const v = pullView(r, p);
  if (v.conflicts.length || !v.commits.length) return null;
  const { files } = mergeTrees(v.before, r.commits[to]!.files, v.after, p.from);
  const made = addCommit(r, { parents: [to, from], message: `Merge pull request #${n} from ${p.from}\n\n${p.title}`, author: ME, files }, now);
  return { ...made.repo, remote: { ...r.remote, branches: { ...r.remote.branches, [p.to]: made.id }, pulls: r.remote.pulls.map((x) => (x.n === n ? { ...x, state: 'merged', commit: made.id } : x)) } };
}

// --- criação, limites e gravação

export function newRepo(url: string, author: string, message: string, files: Record<string, string>, now: Date): Repo {
  const tree = Object.fromEntries(Object.entries(files).map(([p, t]) => [p, tidy(t)]));
  const blank: Repo = { url, cloned: false, files: {}, index: {}, commits: {}, branches: {}, head: 'main', tracking: {}, upstream: [], merging: null, remote: { branches: {}, protected: [], pulls: [] }, visits: 0 };
  const { repo, id } = addCommit(blank, { parents: [], message, author, files: tree }, now);
  return { ...repo, remote: { ...repo.remote, branches: { main: id } } };
}

const tree = z.record(z.string(), z.number().int().min(0));
/** Forma gravada: cada texto aparece uma vez só, e as árvores apontam para ele. */
export const packedSchema = z.object({
  texts: z.array(z.string()),
  url: z.string(),
  cloned: z.boolean(),
  files: tree,
  index: tree,
  commits: z.array(z.object({ id: z.string(), parents: z.array(z.string()), message: z.string(), author: z.string(), at: z.string(), files: tree })),
  branches: z.record(z.string(), z.string()),
  head: z.string(),
  tracking: z.record(z.string(), z.string()),
  upstream: z.array(z.string()),
  merging: z.object({ kind: z.enum(['merge', 'revert']), theirs: z.string(), source: z.string(), message: z.string(), conflicts: z.array(z.string()), paths: z.array(z.string()) }).nullable(),
  remote: z.object({
    branches: z.record(z.string(), z.string()),
    protected: z.array(z.string()),
    pulls: z.array(z.object({ n: z.number(), title: z.string(), body: z.string(), from: z.string(), to: z.string(), state: z.enum(['open', 'merged']), commit: z.string().optional() })),
  }),
  visits: z.number(),
});
export type Packed = z.infer<typeof packedSchema>;

export function pack(r: Repo): Packed {
  const at = new Map<string, number>();
  const short = (files: Files) => Object.fromEntries(Object.entries(files).map(([p, t]) => { if (!at.has(t)) at.set(t, at.size); return [p, at.get(t)!]; }));
  const commits = Object.values(r.commits).map((c) => ({ ...c, files: short(c.files) }));
  return { ...r, upstream: [...r.upstream], remote: { ...r.remote, protected: [...r.remote.protected], pulls: [...r.remote.pulls] }, commits, files: short(r.files), index: short(r.index), texts: [...at.keys()] };
}
export function unpack({ texts, ...p }: Packed): Repo {
  const full = (files: Record<string, number>): Files => Object.fromEntries(Object.entries(files).map(([path, i]) => [path, texts[i] ?? '']));
  return { ...p, files: full(p.files), index: full(p.index), commits: Object.fromEntries(p.commits.map((c) => [c.id, { ...c, files: full(c.files) }])) };
}

export function overLimit(r: Repo): string | null {
  if (Object.keys(r.commits).length > LIMITS.commits) return `O treino chegou ao limite de ${LIMITS.commits} commits.`;
  if (Object.keys(r.files).length > LIMITS.files) return `O treino aceita até ${LIMITS.files} arquivos.`;
  const texts = new Set([...Object.values(r.files), ...Object.values(r.index), ...Object.values(r.commits).flatMap((c) => Object.values(c.files))]);
  let size = 0;
  for (const t of texts) size += t.length;
  return size > LIMITS.size ? `O treino chegou ao limite de ${LIMITS.size / 1000} KB de texto, somando o histórico.` : null;
}

export const statOf = (before: Files, after: Files) => changed(before, after).map((path) => ({ path, ...countChanges(before[path] ?? '', after[path] ?? ''), kind: before[path] === undefined ? 'new' as const : after[path] === undefined ? 'gone' as const : 'edit' as const }));
