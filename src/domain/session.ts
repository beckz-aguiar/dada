/** Sessão de exercícios. O que é errado volta para o fim da fila até ser acertado. */
export interface Session {
  total: number;
  queue: string[];
  /** Resultado só da primeira tentativa de cada exercício. */
  first: Record<string, boolean>;
}

export function startSession(keys: string[]): Session {
  return { total: keys.length, queue: keys, first: {} };
}

export function answerCurrent(s: Session, correct: boolean): Session {
  const [current, ...rest] = s.queue;
  if (current === undefined) return s;
  return {
    ...s,
    queue: correct ? rest : [...rest, current],
    first: current in s.first ? s.first : { ...s.first, [current]: correct },
  };
}

export const isFinished = (s: Session) => s.queue.length === 0;

export function accuracy(s: Session): number {
  const results = Object.values(s.first);
  return results.length === 0 ? 0 : results.filter(Boolean).length / results.length;
}
