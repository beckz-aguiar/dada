// Conta o tempo de estudo entre duas batidas do relógio. Quem chama informa a hora e os sinais da tela.
import { dayKey } from './gamification';

export const BEAT_MS = 5_000;
export const IDLE_MS = 3 * 60_000;
/** Intervalo maior que isto entre batidas indica suspensão ou relógio alterado. */
const MAX_GAP_MS = 3 * BEAT_MS;

/** Segundos por dia e por origem: id da trilha, `revisao`, `cartoes`, `mapas`, `treino-sql`, `treino-graficos`, `treino-git`, `treino-python` ou `entrevistas`. */
export type StudyLog = Record<string, Record<string, number>>;

export interface Beat {
  from: number;
  to: number;
  lastInput: number;
  focused: boolean;
}

/** Milissegundos de estudo por dia local no intervalo. */
export function studied({ from, to, lastInput, focused }: Beat): Record<string, number> {
  const gap = to - from;
  if (!focused || gap <= 0 || gap > MAX_GAP_MS) return {};
  const end = Math.min(to, lastInput + IDLE_MS);
  const out: Record<string, number> = {};
  for (let at = from; at < end; ) {
    const d = new Date(at);
    const stop = Math.min(end, new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime());
    out[dayKey(d)] = stop - at;
    at = stop;
  }
  return out;
}

export function addStudy(log: StudyLog, source: string, msByDay: Record<string, number>): StudyLog {
  const next = { ...log };
  for (const [day, ms] of Object.entries(msByDay)) {
    const seconds = Math.round(ms / 1000);
    if (seconds > 0) next[day] = { ...next[day], [source]: (next[day]?.[source] ?? 0) + seconds };
  }
  return next;
}

export function timeText(seconds: number): string {
  if (seconds > 0 && seconds < 60) return 'menos de 1 min';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} h${rest ? ` ${rest} min` : ''}`;
}
