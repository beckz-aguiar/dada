export const MAX_ENERGY = 5;
export const ENERGY_MINUTES = 30;
export const MAX_FREEZES = 2;
const DAY = 86_400_000;

export interface Streak {
  count: number;
  best: number;
  lastDay: string | null;
  freezes: number;
}
export interface Energy {
  value: number;
  updatedAt: number;
}

/** Dia no fuso da máquina, como AAAA-MM-DD. */
export function dayKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Dias de calendário entre duas chaves; usa UTC para ignorar horário de verão. */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY);
}

export function lastDays(now: Date, n: number): string[] {
  return Array.from({ length: n }, (_, i) => dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (n - 1 - i))));
}

/** Sequência válida hoje: já considera os dias perdidos que os protetores cobrem. */
export function currentStreak(s: Streak, now: Date): number {
  if (!s.lastDay) return 0;
  const missed = daysBetween(s.lastDay, dayKey(now)) - 1;
  return missed <= s.freezes ? s.count : 0;
}

export function registerDay(s: Streak, now: Date): Streak {
  const today = dayKey(now);
  if (!s.lastDay) return { ...s, count: 1, best: Math.max(1, s.best), lastDay: today };
  const gap = daysBetween(s.lastDay, today);
  if (gap <= 0) return s;
  const missed = gap - 1;
  const kept = missed <= s.freezes;
  const count = kept ? s.count + 1 : 1;
  const left = kept ? s.freezes - missed : s.freezes;
  const earned = count % 7 === 0 ? 1 : 0;
  return { count, best: Math.max(s.best, count), lastDay: today, freezes: Math.min(MAX_FREEZES, left + earned) };
}

export function currentEnergy(e: Energy, now: Date): Energy {
  if (e.value >= MAX_ENERGY) return { value: MAX_ENERGY, updatedAt: now.getTime() };
  const step = ENERGY_MINUTES * 60_000;
  const gained = Math.max(0, Math.floor((now.getTime() - e.updatedAt) / step));
  const value = Math.min(MAX_ENERGY, e.value + gained);
  return { value, updatedAt: value === MAX_ENERGY ? now.getTime() : e.updatedAt + gained * step };
}

export function changeEnergy(e: Energy, delta: number, now: Date): Energy {
  const c = currentEnergy(e, now);
  return { ...c, value: Math.max(0, Math.min(MAX_ENERGY, c.value + delta)) };
}

export type Activity = 'lesson' | 'challenge' | 'review' | 'cards';

export function xpFor(kind: Activity, accuracy: number, items: number): number {
  switch (kind) {
    case 'lesson':
      return 10 + Math.round(accuracy * 10);
    case 'challenge':
      return 20 + Math.round(accuracy * 20);
    case 'review':
      return Math.min(15, items);
    case 'cards':
      return Math.min(20, items);
  }
}

/** Pela primeira simulação completa do dia, qualquer que seja o resultado. */
export const INTERVIEW_XP = 30;

export const PRACTICE_XP = 10;
export const PRACTICE_XP_DAY = 30;
/** Um XP por exercício de variação, com teto por sessão e por dia. */
export const practiceXp = (items: number, today: number) => Math.max(0, Math.min(PRACTICE_XP, items, PRACTICE_XP_DAY - today));

/** XP total para chegar ao nível: 0, 50, 150, 300, 500... */
export const xpToReach = (level: number) => 25 * level * (level - 1);

export function levelOf(xp: number): { level: number; from: number; to: number } {
  let level = 1;
  while (xp >= xpToReach(level + 1)) level++;
  return { level, from: xpToReach(level), to: xpToReach(level + 1) };
}

export interface Facts {
  lessons: number;
  perfects: number;
  trails: number;
  streak: number;
  xp: number;
  reviews: number;
  cards: number;
  maps: number;
}

export const ACHIEVEMENTS: { id: string; title: string; detail: string; icon: string; goal: number; fact: keyof Facts }[] = [
  { id: 'primeira-licao', title: 'Primeiro commit', detail: 'Conclua uma lição', icon: 'Rocket', goal: 1, fact: 'lessons' },
  { id: 'dez-licoes', title: 'Pipeline no ar', detail: 'Conclua 10 lições', icon: 'Workflow', goal: 10, fact: 'lessons' },
  { id: 'sequencia-3', title: 'Aquecendo', detail: 'Estude 3 dias seguidos', icon: 'Flame', goal: 3, fact: 'streak' },
  { id: 'sequencia-7', title: 'Carga semanal', detail: 'Estude 7 dias seguidos', icon: 'CalendarCheck', goal: 7, fact: 'streak' },
  { id: 'sequencia-30', title: 'Alta disponibilidade', detail: 'Estude 30 dias seguidos', icon: 'Trophy', goal: 30, fact: 'streak' },
  { id: 'perfeitas-5', title: 'Dado limpo', detail: 'Conclua 5 lições sem errar', icon: 'Sparkles', goal: 5, fact: 'perfects' },
  { id: 'trilha-completa', title: 'Ponta a ponta', detail: 'Conclua todas as lições de uma trilha', icon: 'Flag', goal: 1, fact: 'trails' },
  { id: 'xp-500', title: 'Grande volume', detail: 'Some 500 XP', icon: 'Zap', goal: 500, fact: 'xp' },
  { id: 'revisoes-100', title: 'Memória persistente', detail: 'Revise 100 itens', icon: 'Brain', goal: 100, fact: 'reviews' },
  { id: 'cartoes-10', title: 'Coleção própria', detail: 'Tenha 10 cartões', icon: 'Layers', goal: 10, fact: 'cards' },
  { id: 'primeiro-mapa', title: 'Tudo se conecta', detail: 'Crie um mapa mental', icon: 'Network', goal: 1, fact: 'maps' },
];

export function newAchievements(facts: Facts, owned: Record<string, string>): string[] {
  return ACHIEVEMENTS.filter((a) => !(a.id in owned) && facts[a.fact] >= a.goal).map((a) => a.id);
}
