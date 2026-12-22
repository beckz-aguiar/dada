import { DefaultScheduler } from 'ts-fsrs';

export type Grade = 1 | 2 | 3 | 4;
export const GRADES: { grade: Grade; label: string }[] = [
  { grade: 1, label: 'Esqueci' },
  { grade: 2, label: 'Difícil' },
  { grade: 3, label: 'Lembrei' },
  { grade: 4, label: 'Fácil' },
];

const scheduler = await DefaultScheduler();
type FsrsCard = ReturnType<typeof scheduler.newCard>;

/** Estado do FSRS com datas em ISO, pronto para virar JSON. */
export type Memory = Omit<FsrsCard, 'dueAt' | 'lastReviewAt'> & { dueAt: string; lastReviewAt: string | null };

const pack = (c: FsrsCard): Memory => ({
  ...c,
  dueAt: c.dueAt.toISOString(),
  lastReviewAt: c.lastReviewAt ? c.lastReviewAt.toISOString() : null,
});
const unpack = (m: Memory): FsrsCard =>
  ({ ...m, dueAt: new Date(m.dueAt), lastReviewAt: m.lastReviewAt ? new Date(m.lastReviewAt) : null }) as FsrsCard;

export const newMemory = (now: Date): Memory => pack(scheduler.newCard({ now }));

export function review(m: Memory, grade: Grade, now: Date): Memory {
  return pack(scheduler.review({ card: unpack(m), now, grade }).card);
}

export const isDue = (m: Memory, now: Date) => Date.parse(m.dueAt) <= now.getTime();

/** Intervalo curto e legível até a próxima revisão. */
export function intervalText(m: Memory, now: Date): string {
  const minutes = Math.max(1, Math.round((Date.parse(m.dueAt) - now.getTime()) / 60_000));
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 1440) return `${Math.round(minutes / 60)} h`;
  const days = Math.round(minutes / 1440);
  if (days < 30) return days === 1 ? '1 dia' : `${days} dias`;
  const months = Math.round(days / 30);
  if (months < 12) return months === 1 ? '1 mês' : `${months} meses`;
  const years = Math.round(days / 365);
  return years <= 1 ? '1 ano' : `${years} anos`;
}
