// Comparação e junção de textos linha a linha, com as mesmas regras do Git.

/** Linhas com a quebra no fim, para que juntar devolva o texto original. */
export const linesOf = (text: string): string[] => text.match(/[^\n]*\n|[^\n]+$/g) ?? [];

/** Troca de `a[a..aEnd)` por `b[b..bEnd)`. */
export interface Hunk { a: number; aEnd: number; b: number; bEnd: number }

const MAX_CELLS = 4_000_000;

export function diff(a: string[], b: string[]): Hunk[] {
  let top = 0;
  while (top < a.length && top < b.length && a[top] === b[top]) top++;
  let [n, m] = [a.length, b.length];
  while (n > top && m > top && a[n - 1] === b[m - 1]) { n--; m--; }
  const [h, w] = [n - top, m - top];
  if (h === 0 && w === 0) return [];
  // Texto enorme e todo diferente: uma troca só, em vez de travar a tela.
  if (h === 0 || w === 0 || h * w > MAX_CELLS) return [{ a: top, aEnd: n, b: top, bEnd: m }];
  // common[i][j]: maior sequência em comum a partir de a[i] e b[j].
  const row = w + 1;
  const common = new Uint32Array((h + 1) * row);
  for (let i = h - 1; i >= 0; i--) for (let j = w - 1; j >= 0; j--) {
    common[i * row + j] = a[top + i] === b[top + j] ? common[(i + 1) * row + j + 1]! + 1 : Math.max(common[(i + 1) * row + j]!, common[i * row + j + 1]!);
  }
  const out: Hunk[] = [];
  let [i, j] = [0, 0];
  while (i < h || j < w) {
    if (i < h && j < w && a[top + i] === b[top + j]) { i++; j++; continue; }
    const start = { a: top + i, b: top + j };
    while (i < h || j < w) {
      if (i < h && j < w && a[top + i] === b[top + j]) break;
      if (j >= w || (i < h && common[(i + 1) * row + j]! >= common[i * row + j + 1]!)) i++;
      else j++;
    }
    out.push({ ...start, aEnd: top + i, bEnd: top + j });
  }
  return out;
}

export function countChanges(before: string, after: string): { added: number; removed: number } {
  return diff(linesOf(before), linesOf(after)).reduce((n, h) => ({ added: n.added + h.bEnd - h.b, removed: n.removed + h.aEnd - h.a }), { added: 0, removed: 0 });
}

export interface PatchLine { kind: 'head' | 'same' | 'add' | 'del'; text: string }

/** Trechos alterados com três linhas de contexto. */
export function patch(before: string, after: string): PatchLine[] {
  const CONTEXT = 3;
  const [a, b] = [linesOf(before), linesOf(after)];
  const groups: Hunk[][] = [];
  for (const h of diff(a, b)) {
    const last = groups.at(-1);
    if (last && h.a - last.at(-1)!.aEnd <= 2 * CONTEXT) last.push(h);
    else groups.push([h]);
  }
  const clean = (l: string) => l.replace(/\n$/, '');
  return groups.flatMap((g) => {
    const from = Math.max(0, g[0]!.a - CONTEXT);
    const to = Math.min(a.length, g.at(-1)!.aEnd + CONTEXT);
    const bFrom = from + g[0]!.b - g[0]!.a;
    const bTo = to + g.at(-1)!.bEnd - g.at(-1)!.aEnd;
    const range = (start: number, n: number) => `${n === 0 ? start : start + 1}${n === 1 ? '' : `,${n}`}`;
    const out: PatchLine[] = [{ kind: 'head', text: `@@ -${range(from, to - from)} +${range(bFrom, bTo - bFrom)} @@` }];
    let at = from;
    for (const h of g) {
      for (; at < h.a; at++) out.push({ kind: 'same', text: clean(a[at]!) });
      for (; at < h.aEnd; at++) out.push({ kind: 'del', text: clean(a[at]!) });
      for (const l of b.slice(h.b, h.bEnd)) out.push({ kind: 'add', text: clean(l) });
    }
    for (; at < to; at++) out.push({ kind: 'same', text: clean(a[at]!) });
    return out;
  });
}

type Chunk = { conflict: false; same: boolean; lines: string[] } | { conflict: true; ours: string[]; theirs: string[] };

/** Conflitos separados por até tantas linhas iguais viram um só, como no Git. */
const GLUE = 3;

export function merge3(base: string, ours: string, theirs: string, label: string): { text: string; conflicts: number } {
  const [o, a, b] = [linesOf(base), linesOf(ours), linesOf(theirs)];
  const [left, right] = [diff(o, a), diff(o, b)];
  const chunks: Chunk[] = [];
  const same = (lines: string[]) => { if (lines.length) chunks.push({ conflict: false, same: true, lines }); };
  let [i, j, at, da, db] = [0, 0, 0, 0, 0];
  while (i < left.length || j < right.length) {
    const lo = Math.min(left[i]?.a ?? Infinity, right[j]?.a ?? Infinity);
    let hi = lo;
    const [i0, j0] = [i, j];
    const [a0, b0] = [lo + da, lo + db];
    // Mudanças que se sobrepõem ou se encostam são decididas juntas.
    for (;;) {
      const l = left[i];
      const r = right[j];
      if (l && l.a <= hi && !(i === i0 && j === j0 && r && r.a < l.a)) { hi = Math.max(hi, l.aEnd); da = l.bEnd - l.aEnd; i++; }
      else if (r && r.a <= hi) { hi = Math.max(hi, r.aEnd); db = r.bEnd - r.aEnd; j++; }
      else break;
    }
    same(o.slice(at, lo));
    at = hi;
    const [mine, other] = [a.slice(a0, hi + da), b.slice(b0, hi + db)];
    if (j === j0) chunks.push({ conflict: false, same: false, lines: mine });
    else if (i === i0) chunks.push({ conflict: false, same: false, lines: other });
    else {
      // Linhas iguais nos dois lados saem do conflito.
      let p = 0;
      for (const h of diff(mine, other)) {
        same(mine.slice(p, h.a));
        chunks.push({ conflict: true, ours: mine.slice(h.a, h.aEnd), theirs: other.slice(h.b, h.bEnd) });
        p = h.aEnd;
      }
      same(mine.slice(p));
    }
  }
  same(o.slice(at));

  const glued: Chunk[] = [];
  for (let k = 0; k < chunks.length; k++) {
    const c = chunks[k]!;
    const last = glued.at(-1);
    let gap: string[] = [];
    let n = k;
    while (chunks[n] && !chunks[n]!.conflict && (chunks[n] as { same: boolean }).same) gap = gap.concat((chunks[n++] as { lines: string[] }).lines);
    const next = chunks[n];
    if (last?.conflict && next?.conflict && gap.length <= GLUE) {
      last.ours = [...last.ours, ...gap, ...next.ours];
      last.theirs = [...last.theirs, ...gap, ...next.theirs];
      k = n;
    } else glued.push(c.conflict ? { ...c } : c);
  }
  const ended = (lines: string[]) => { const t = lines.join(''); return t && !t.endsWith('\n') ? `${t}\n` : t; };
  return {
    text: glued.map((c) => (c.conflict ? `<<<<<<< HEAD\n${ended(c.ours)}=======\n${ended(c.theirs)}>>>>>>> ${label}\n` : c.lines.join(''))).join(''),
    conflicts: glued.filter((c) => c.conflict).length,
  };
}

/** Trecho disputado que ainda está no texto. As linhas contam a partir de 1. */
export interface Dispute { line: number; end: number; ours: string[]; theirs: string[]; label: string }

export function disputes(text: string): Dispute[] {
  const lines = linesOf(text);
  const out: Dispute[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i]!.startsWith('<<<<<<< ')) continue;
    const middle = lines.findIndex((l, n) => n > i && l.trimEnd() === '=======');
    const end = lines.findIndex((l, n) => n > middle && l.startsWith('>>>>>>> '));
    if (middle < 0 || end < 0) break;
    out.push({ line: i + 1, end: end + 1, ours: lines.slice(i + 1, middle), theirs: lines.slice(middle + 1, end), label: lines[end]!.slice(8).trim() });
    i = end;
  }
  return out;
}

/** Linha da primeira marca de conflito, mesmo que o bloco esteja incompleto. */
export const markerLine = (text: string): number => linesOf(text).findIndex((l) => /^(<{7} |={7}\s*$|>{7} )/.test(l)) + 1;

export function settle(text: string, d: Dispute, keep: 'ours' | 'theirs' | 'both'): string {
  const lines = linesOf(text);
  const chosen = keep === 'ours' ? d.ours : keep === 'theirs' ? d.theirs : [...d.ours, ...d.theirs];
  return [...lines.slice(0, d.line - 1), ...chosen, ...lines.slice(d.end)].join('');
}
