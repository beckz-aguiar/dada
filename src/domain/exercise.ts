import type { Exercise } from './content';

/** Resposta da pessoa. O formato depende do tipo do exercício. */
export type Answer = string | number | string[] | Record<string, string>;

export type Random = () => number;

export function shuffle<T>(list: readonly T[], random: Random = Math.random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Embaralha garantindo que o resultado não saia na ordem original. */
export function shuffleAway<T>(list: readonly T[], random: Random = Math.random): T[] {
  const out = shuffle(list, random);
  return out.length > 1 && out.every((v, i) => v === list[i]) ? [...out.slice(1), out[0]!] : out;
}

const BLANK = /\{\{(.+?)\}\}/g;

export function blanks(text: string): string[] {
  return [...text.matchAll(BLANK)].map((m) => m[1]!);
}

/** Texto fixo entre as lacunas; sempre tem uma parte a mais que o número de lacunas. */
export function fillParts(text: string): string[] {
  return text.split(/\{\{.+?\}\}/);
}

const sameList = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((v, i) => v === b[i]);
const sameSet = (a: readonly string[], b: readonly string[]) => sameList([...a].sort(), [...b].sort());

function solutionMap(ex: Extract<Exercise, { type: 'match' | 'sort' }>): Record<string, string> {
  if (ex.type === 'match') return Object.fromEntries(ex.pairs);
  return Object.fromEntries(Object.entries(ex.groups).flatMap(([group, items]) => items.map((i) => [i, group])));
}

export function isCorrect(ex: Exercise, answer: Answer): boolean {
  switch (ex.type) {
    case 'choice':
      return answer === ex.correct;
    case 'spot':
      return answer === ex.errorLine;
    case 'multi':
      return Array.isArray(answer) && sameSet(answer, ex.correct);
    case 'order':
      return Array.isArray(answer) && sameList(answer, ex.items);
    case 'fill':
      return Array.isArray(answer) && sameList(answer, blanks(ex.text));
    case 'match':
    case 'sort': {
      if (typeof answer !== 'object' || Array.isArray(answer)) return false;
      const solution = solutionMap(ex);
      const keys = Object.keys(solution);
      return keys.length === Object.keys(answer).length && keys.every((k) => answer[k] === solution[k]);
    }
  }
}

/** Resposta certa em texto, para mostrar depois do erro. */
export function solutionText(ex: Exercise): string {
  switch (ex.type) {
    case 'choice':
      return ex.correct;
    case 'multi':
      return ex.correct.join('; ');
    case 'order':
      return ex.items.join(' → ');
    case 'fill':
      return blanks(ex.text).join(', ');
    case 'spot':
      return `Linha ${ex.errorLine}: ${ex.lines[ex.errorLine - 1]}`;
    case 'match':
      return ex.pairs.map(([a, b]) => `${a} = ${b}`).join('; ');
    case 'sort':
      return Object.entries(ex.groups).map(([g, items]) => `${g}: ${items.join(', ')}`).join('; ');
  }
}
