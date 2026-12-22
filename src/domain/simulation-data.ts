// O que fica guardado de uma simulação de entrevista. A regra está em simulation.ts.
import { z } from 'zod';

const answerSchema = z.object({
  text: z.string(),
  spoken: z.boolean(),
  unknown: z.boolean(),
  answered: z.boolean(),
  /** A pessoa já comparou com o roteiro. */
  reviewed: z.boolean(),
  /** Pontos marcados, pela posição na pergunta. */
  points: z.array(z.number()),
  /** Pontos esperados na senioridade da vaga: marcados e total. */
  covered: z.number(),
  total: z.number(),
  seconds: z.number(),
});
const itemSchema = z.object({
  kind: z.enum(['pergunta', 'caso', 'sql', 'python', 'graficos']),
  round: z.enum(['conversa', 'conceitos', 'pratica', 'caso']),
  id: z.string(),
  topic: z.string().nullable(),
  /** Só na prática: qual das perguntas do ambiente vem depois do desafio. */
  variant: z.number().default(0),
  /** Só na prática: correção do Dada, o que foi entregue, se a solução foi vista e o tempo. */
  solved: z.boolean().nullable(),
  work: z.array(z.object({ kind: z.enum(['code', 'text']), text: z.string() })),
  seen: z.boolean(),
  seconds: z.number(),
  answers: z.array(answerSchema),
});
export const simulationSchema = z.object({
  id: z.string(),
  at: z.string(),
  endedAt: z.string().nullable(),
  seniority: z.enum(['junior', 'pleno', 'senior']),
  scope: z.enum(['completa', 'conversa', 'conceitos', 'pratica', 'caso']),
  /** Retorno a cada pergunta ou só no final. */
  guided: z.boolean(),
  clock: z.boolean(),
  /** Encerrada antes do fim. */
  cut: z.boolean(),
  items: z.array(itemSchema),
});
export type Answer = z.infer<typeof answerSchema>;
export type SimItem = z.infer<typeof itemSchema>;
export type Simulation = z.infer<typeof simulationSchema>;
