import { z } from 'zod';
import type { Memory } from '../domain/srs';

const memory = z.custom<Memory>((v) => {
  const m = v as Memory | null;
  return typeof m === 'object' && m !== null && !Number.isNaN(Date.parse(m.dueAt)) && typeof m.stability === 'number';
}, 'Agenda de revisão inválida');

export const cardSchema = z.object({
  id: z.string(),
  deckId: z.string(),
  front: z.string(),
  back: z.string(),
  hint: z.string().default(''),
  color: z.string(),
  icon: z.string(),
  memory,
});
export const deckSchema = z.object({ id: z.string(), name: z.string(), color: z.string(), icon: z.string() });

const mapSchema = z.object({
  id: z.string(),
  title: z.string(),
  updatedAt: z.string(),
  ideas: z.array(z.object({ id: z.string(), x: z.number(), y: z.number(), label: z.string(), note: z.string(), color: z.string() })),
  links: z.array(z.object({ id: z.string(), from: z.string(), to: z.string() })),
});

export const dataSchema = z.object({
  app: z.literal('dada'),
  version: z.literal(1),
  name: z.string(),
  xp: z.number().min(0),
  streak: z.object({ count: z.number(), best: z.number(), lastDay: z.string().nullable(), freezes: z.number() }),
  energy: z.object({ value: z.number(), updatedAt: z.number() }),
  activity: z.record(z.string(), z.number()),
  lessons: z.record(z.string(), z.object({ times: z.number(), best: z.number(), at: z.string() })),
  challenges: z.record(z.string(), z.number()),
  perfects: z.number(),
  reviews: z.number(),
  memory: z.record(z.string(), memory),
  achievements: z.record(z.string(), z.string()),
  decks: z.array(deckSchema),
  cards: z.array(cardSchema),
  maps: z.array(mapSchema),
  settings: z.object({
    theme: z.enum(['auto', 'light', 'dark']),
    energy: z.boolean(),
    unlockAll: z.boolean(),
    sound: z.boolean(),
    dailyGoal: z.number().min(10),
  }),
});

export type Data = z.infer<typeof dataSchema>;
export type Card = z.infer<typeof cardSchema>;
export type Deck = z.infer<typeof deckSchema>;

export function emptyData(now: Date): Data {
  return {
    app: 'dada',
    version: 1,
    name: '',
    xp: 0,
    streak: { count: 0, best: 0, lastDay: null, freezes: 1 },
    energy: { value: 5, updatedAt: now.getTime() },
    activity: {},
    lessons: {},
    challenges: {},
    perfects: 0,
    reviews: 0,
    memory: {},
    achievements: {},
    decks: [],
    cards: [],
    maps: [],
    settings: { theme: 'auto', energy: true, unlockAll: false, sound: true, dailyGoal: 30 },
  };
}

/** Lê uma cópia; devolve null se não for um arquivo válido do Dada. */
export function parseData(text: string): Data | null {
  try {
    const result = dataSchema.safeParse(JSON.parse(text));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}
