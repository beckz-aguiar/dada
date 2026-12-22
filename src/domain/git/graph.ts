// Desenho do histórico: em que coluna fica cada commit e que ligações saem dele.
import type { Commit } from './repo';

export interface Row { commit: Commit; lane: number }

/**
 * `list` vem do mais novo para o mais antigo, e `tips` na ordem de importância:
 * a primeira branch fica na primeira coluna, seguindo sempre o primeiro pai.
 */
export function lanes(list: Commit[], tips: string[]): Row[] {
  const at = new Map(list.map((c, i) => [c.id, i]));
  const lane = new Map<string, number>();
  const busy: { from: number; to: number; lane: number }[] = [];
  // Os segundos pais também iniciam linhas, mesmo que a branch deles já tenha sido apagada.
  for (const tip of [...tips, ...list.flatMap((c) => c.parents.slice(1)), ...list.map((c) => c.id)]) {
    if (!at.has(tip) || lane.has(tip)) continue;
    const line: string[] = [];
    let id: string | undefined = tip;
    while (id && at.has(id) && !lane.has(id)) { line.push(id); id = list[at.get(id)!]!.parents[0]; }
    // A linha ocupa a coluna do commit que a recebe até o commit de onde ela saiu.
    const child = list.findIndex((c) => c.parents.slice(1).includes(tip));
    const from = child >= 0 ? child : at.get(tip)!;
    const to = id && at.has(id) ? at.get(id)! : at.get(line.at(-1)!)!;
    let n = 0;
    while (busy.some((b) => b.lane === n && b.from < to && from < b.to || b.lane === n && (n === 0 || (b.from === from && b.to === to)))) n++;
    busy.push({ from, to, lane: n });
    for (const x of line) lane.set(x, n);
  }
  return list.map((commit) => ({ commit, lane: lane.get(commit.id)! }));
}

/** Ordem do `--graph`: cada linha de trabalho aparece inteira, e um commit só depois de todos os filhos. */
export function topological(list: Commit[]): Commit[] {
  const waiting = new Map(list.map((c) => [c.id, 0]));
  for (const c of list) for (const p of c.parents) if (waiting.has(p)) waiting.set(p, waiting.get(p)! + 1);
  const byId = new Map(list.map((c) => [c.id, c]));
  const stack = list.filter((c) => waiting.get(c.id) === 0).reverse();
  const out: Commit[] = [];
  while (stack.length) {
    const c = stack.pop()!;
    out.push(c);
    for (const p of c.parents) {
      if (!byId.has(p)) continue;
      waiting.set(p, waiting.get(p)! - 1);
      if (waiting.get(p) === 0) stack.push(byId.get(p)!);
    }
  }
  return out;
}

/** Versão em texto, para `git log --graph`. */
export function asciiGraph(list: Commit[], text: (c: Commit) => string): string {
  const out: string[] = [];
  let open: string[] = [];
  for (const c of list) {
    let at = open.indexOf(c.id);
    if (at < 0) at = open.push(c.id) - 1;
    // Linhas que chegam ao mesmo commit se encontram antes dele.
    for (let i = open.lastIndexOf(c.id); i > at; i = open.lastIndexOf(c.id)) {
      out.push(`${open.slice(0, i).map(() => '|').join(' ')}/${open.slice(i + 1).map(() => ' /').join('')}`);
      open.splice(i, 1);
    }
    out.push(`${open.map((_, n) => (n === at ? '*' : '|')).join(' ')} ${c.parents.length > 1 && at === open.length - 1 ? '  ' : ''}${text(c)}`);
    const [first, second] = c.parents;
    if (first) open[at] = first;
    else open = open.filter((_, n) => n !== at);
    if (second) {
      open.splice(at + 1, 0, second);
      out.push(`${open.slice(0, at + 1).map(() => '|').join(' ')}\\${open.slice(at + 2).map(() => ' \\').join('')}`);
    }
  }
  return out.join('\n');
}
