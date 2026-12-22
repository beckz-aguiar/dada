// Variação: um exercício comum cujos textos podem receber valores sorteados.
import type { Exercise, Variation } from './content';
import { blanks, shuffle, type Random } from './exercise';
import { evaluate, lookup, type Scope } from './formula';

/** 1234.5 vira "1.234,5"; com casas, "1.234,50"; "cru" serve para código. */
function show(value: unknown, format?: string): string {
  if (typeof value !== 'number') return String(value);
  if (!Number.isFinite(value)) throw new Error('Conta sem resultado');
  if (format === 'cru') return String(value);
  const places = format === undefined ? undefined : Number(format);
  return value.toLocaleString('pt-BR', { minimumFractionDigits: places ?? 0, maximumFractionDigits: places ?? 2 });
}

/** `{nome}` ou `{nome:1}`. Dentro de lacuna, `{{{nome}}}`. Chaves duplas continuam sendo lacuna. */
function fillText(text: string, scope: Scope): string {
  const value = (expr: string) => { const [name, format] = expr.split(':') as [string, string?]; return show(lookup(scope, name.trim()), format); };
  return text
    .replace(/\{\{\{([^{}]+)\}\}\}/g, (_, e: string) => `{{${value(e)}}}`)
    .replace(/(?<!\{)\{([^{}]+)\}(?!\})/g, (_, e: string) => value(e));
}

function fillAll<T>(node: T, scope: Scope): T {
  if (typeof node === 'string') return fillText(node, scope) as T;
  if (Array.isArray(node)) return node.map((n) => fillAll(n, scope)) as T;
  if (node !== null && typeof node === 'object') return Object.fromEntries(Object.entries(node).map(([k, v]) => [fillText(k, scope), fillAll(v, scope)])) as T;
  return node;
}

const unique = (list: readonly string[]) => new Set(list).size === list.length;

/** Há uma só resposta certa e nenhuma opção repetida. */
export function isClear(ex: Exercise): boolean {
  switch (ex.type) {
    case 'choice': return unique([ex.correct, ...ex.wrong]);
    case 'multi': return unique([...ex.correct, ...ex.wrong]);
    case 'order': return unique(ex.items);
    case 'match': return unique(ex.pairs.map((p) => p[0])) && unique(ex.pairs.map((p) => p[1]));
    case 'sort': return unique(Object.values(ex.groups).flat());
    case 'fill': return blanks(ex.text).length > 0 && !ex.extra.some((x) => blanks(ex.text).includes(x));
    case 'spot': return ex.errorLine <= ex.lines.length;
  }
}

const TRIES = 100;
export function build(variation: Variation, random: Random): Exercise {
  const { vars = {}, calc = {}, when, ...exercise } = variation;
  for (let t = 0; t < TRIES; t++) {
    const scope: Scope = {};
    for (const [name, v] of Object.entries(vars)) {
      if (Array.isArray(v)) scope[name] = v[Math.floor(random() * v.length)];
      else { const step = v.step ?? 1; scope[name] = v.from + step * Math.floor(random() * (Math.floor((v.to - v.from) / step) + 1)); }
    }
    for (const [name, formula] of Object.entries(calc)) scope[name] = evaluate(formula, scope);
    if (when !== undefined && !evaluate(when, scope)) continue;
    const ex = fillAll(exercise as Exercise, scope);
    if (isClear(ex)) return ex;
  }
  throw new Error(`A variação ${variation.id} não encontrou valores sem ambiguidade`);
}

export interface PracticeSource {
  lessonId: string;
  weight: number;
  variations: Variation[];
}
export interface PracticeItem {
  key: string;
  lessonId: string;
  exercise: Exercise;
}

const statement = ({ why: _, id: __, ...visible }: Exercise) => JSON.stringify(visible);

/** Uma de cada lição e o restante conforme o peso, sem repetir enunciado. */
export function buildPractice(sources: PracticeSource[], size: number, random: Random): PracticeItem[] {
  const items: PracticeItem[] = [];
  const seen = new Set<string>();
  const uses = new Map<Variation, number>();
  const open = sources.filter((s) => s.variations.length > 0);
  const add = (s: PracticeSource): boolean => {
    // Primeiro as que ainda não apareceram; depois as mesmas, com outros valores.
    const options = shuffle(s.variations, random).sort((a, b) => (uses.get(a) ?? 0) - (uses.get(b) ?? 0));
    for (const v of options) {
      for (let t = 0; t < (v.vars ? 5 : 1); t++) {
        const exercise = build(v, random);
        const id = statement(exercise);
        if (seen.has(id)) continue;
        seen.add(id);
        uses.set(v, (uses.get(v) ?? 0) + 1);
        items.push({ key: `${s.lessonId}#${items.length}`, lessonId: s.lessonId, exercise });
        return true;
      }
    }
    return false;
  };
  for (const s of open) add(s);
  let left = [...open];
  while (items.length < size && left.length > 0) {
    let at = random() * left.reduce((n, s) => n + s.weight, 0);
    const pick = left.find((s) => (at -= s.weight) < 0) ?? left.at(-1)!;
    if (!add(pick)) left = left.filter((s) => s !== pick);
  }
  return shuffle(items, random);
}
