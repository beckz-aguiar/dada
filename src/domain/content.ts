import { z } from 'zod';

const text = z.string().trim().min(1);
const base = { id: text, q: text, code: z.string().optional(), why: text };

export const exerciseSchema = z.discriminatedUnion('type', [
  z.strictObject({ ...base, type: z.literal('choice'), correct: text, wrong: z.array(text).min(2) }),
  z.strictObject({ ...base, type: z.literal('multi'), correct: z.array(text).min(2), wrong: z.array(text).min(1) }),
  z.strictObject({ ...base, type: z.literal('order'), items: z.array(text).min(3) }),
  z.strictObject({ ...base, type: z.literal('match'), pairs: z.array(z.tuple([text, text])).min(3) }),
  /** Lacunas entre chaves duplas: SELECT {{*}} FROM t */
  z.strictObject({ ...base, type: z.literal('fill'), text, extra: z.array(text).min(1) }),
  /** errorLine começa em 1 */
  z.strictObject({ ...base, type: z.literal('spot'), lines: z.array(text).min(2), errorLine: z.number().int().min(1) }),
  z.strictObject({ ...base, type: z.literal('sort'), groups: z.record(text, z.array(text).min(1)) }),
]);

export const WIDGETS = [
  'joins', 'star', 'git', 'regression', 'outlier', 'threshold',
  'filter', 'overfit', 'charts', 'groupby', 'partition', 'normal',
] as const;

const widgetSchema = z.union([
  z.strictObject({ kind: z.enum(WIDGETS) }),
  z.strictObject({ kind: z.literal('flow'), nodes: z.array(z.strictObject({ label: text, detail: text })).min(2).max(6) }),
  z.strictObject({
    kind: z.literal('compare'),
    options: z.array(z.strictObject({ label: text, detail: text, points: z.array(text).min(1), code: z.string().optional() })).min(2).max(4),
  }),
]);

export const stepSchema = z.strictObject({
  title: text,
  text,
  code: z.string().optional(),
  widget: widgetSchema.optional(),
  concept: z.strictObject({ term: text, definition: text }).optional(),
});

export const lessonSchema = z.strictObject({
  id: text,
  title: text,
  summary: text,
  steps: z.array(stepSchema).min(2),
  exercises: z.array(exerciseSchema).min(5),
});

export const AREAS = ['Base', 'Engenharia', 'Análise e BI', 'Ciência e ML', 'Ferramentas'] as const;

export const trailSchema = z.strictObject({
  id: text,
  title: text,
  area: z.enum(AREAS),
  order: z.number(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  icon: text,
  description: text,
  reviewedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  lessons: z.array(lessonSchema).min(1),
});

/** Objetivo de estudo: sugere uma ordem de trilhas, sem restringir as outras. */
export const goalSchema = z.strictObject({ id: text, title: text, description: text, trails: z.array(text) });

export type Goal = z.infer<typeof goalSchema>;
export type Exercise = z.infer<typeof exerciseSchema>;
export type Step = z.infer<typeof stepSchema>;
export type Widget = z.infer<typeof widgetSchema>;
export type Lesson = z.infer<typeof lessonSchema>;
export type Trail = z.infer<typeof trailSchema>;
