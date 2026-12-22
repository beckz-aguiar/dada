// Triagem e ponto de partida: por onde começar uma trilha que tem níveis.
import { LEVELS, type Level, type Lesson, type PlacementQuestion, type Trail } from './content';

/** Acertou ou não cada pergunta, pelo id. "Não sei" é uma resposta que não está certa. */
export type Answers = Record<string, boolean>;

export type PlacementStep =
  | { kind: 'ask'; question: PlacementQuestion; lesson: Lesson }
  /** `cause` é a lição que motivou a sugestão; null quando tudo estava certo. */
  | { kind: 'result'; start: Lesson; firm: Lesson[]; cause: Lesson | null };

/** Lições da trilha por nível, na ordem. Trilha sem níveis devolve lista vazia. */
export const levelsOf = (trail: Trail): { level: Level; lessons: Lesson[] }[] =>
  LEVELS.map((level) => ({ level, lessons: trail.lessons.filter((l) => l.level === level) })).filter((g) => g.lessons.length > 0);

/** Um nível por vez. Uma lição está firme com todas as respostas certas; a primeira que não estiver é a sugerida. */
export function nextStep(trail: Trail, questions: PlacementQuestion[], answers: Answers): PlacementStep {
  const groups = levelsOf(trail);
  const firm: Lesson[] = [];
  for (const { lessons } of groups.slice(0, -1)) {
    const asked = lessons.map((lesson) => ({ lesson, list: questions.filter((q) => q.lesson === lesson.id) }));
    for (const { lesson, list } of asked) {
      const question = list.find((q) => !(q.id in answers));
      if (question) return { kind: 'ask', question, lesson };
    }
    const cause = asked.find(({ list }) => list.some((q) => !answers[q.id]))?.lesson ?? null;
    firm.push(...asked.filter(({ list }) => list.every((q) => answers[q.id])).map((a) => a.lesson));
    if (cause) return { kind: 'result', start: cause, firm, cause };
  }
  return { kind: 'result', start: groups.at(-1)!.lessons[0]!, firm, cause: null };
}

/** Lições antes do ponto de partida que a pessoa não concluiu. */
export function skipped(trail: Trail, start: string | undefined, done: Record<string, unknown>): Lesson[] {
  const at = trail.lessons.findIndex((l) => l.id === start);
  return trail.lessons.slice(0, Math.max(0, at)).filter((l) => !(l.id in done));
}

export const CHALLENGE_SIZE = 16;
/** Exercícios por lição no desafio: até quatro, sem passar do tamanho máximo. */
export const challengeShare = (lessons: number) => Math.max(1, Math.min(4, Math.floor(CHALLENGE_SIZE / Math.max(1, lessons))));
