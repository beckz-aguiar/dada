// Preparo para entrevista: a vaga que a pessoa informa e os assuntos que ela pede.
import { z } from 'zod';
import { simulationSchema } from './simulation-data';

const text = z.string().min(1);

export const topicSchema = z.strictObject({
  id: text, title: text, description: text,
  /** Palavras reconhecidas na descrição da vaga. */
  terms: z.array(text).min(1),
  /** Assuntos que são base deste. */
  needs: z.array(text),
  lessons: z.array(text),
  practice: z.enum(['sql', 'python', 'graficos', 'git']).optional(),
  /** Para o que o Dada não ensina, ou ensina só em parte. */
  summary: text.optional(),
}).refine((t) => t.lessons.length > 0 || t.summary, 'Assunto sem lição precisa de resumo');

const weight = z.int().min(0).max(3);
export const roleSchema = z.strictObject({
  id: text, title: text, description: text,
  /** Peso por assunto: Júnior, Pleno e Sênior. */
  weights: z.record(text, z.tuple([weight, weight, weight])),
});

export type Topic = z.infer<typeof topicSchema>;
export type Role = z.infer<typeof roleSchema>;

export const SENIORITIES = [
  { id: 'junior', title: 'Júnior' },
  { id: 'pleno', title: 'Pleno' },
  { id: 'senior', title: 'Sênior' },
] as const;
export type Seniority = (typeof SENIORITIES)[number]['id'];

/** Quanto a pessoa já sabe. A posição na lista é o valor guardado. */
export const RATINGS = ['Nunca vi', 'Conheço a ideia', 'Já usei com ajuda', 'Uso com segurança'] as const;

export const jobSchema = z.object({
  id: z.string(),
  role: z.string(),
  seniority: z.enum(['junior', 'pleno', 'senior']),
  name: z.string(),
  company: z.string(),
  /** Dia da entrevista, no formato AAAA-MM-DD. */
  date: z.iso.date().nullable(),
  /** Assuntos que a vaga pede e quanto a pessoa sabe de cada um; nulo quando ela não informou. */
  topics: z.record(z.string(), z.int().min(0).max(3).nullable()),
  /** Assuntos que a pessoa tirou do preparo. */
  skipped: z.array(z.string()).default([]),
  /** Como foi a entrevista. */
  note: z.string().default(''),
  archived: z.boolean().default(false),
  /** Da mais nova para a mais antiga. */
  simulations: z.array(simulationSchema).default([]),
  updatedAt: z.string(),
});
export type Job = z.infer<typeof jobSchema>;

/** Vaga ainda no formulário. */
export type JobDraft = Omit<Job, 'role' | 'seniority'> & { role: string | null; seniority: Seniority | null };

export const weightOf = (role: Role, seniority: Seniority, topic: string): number =>
  role.weights[topic]?.[SENIORITIES.findIndex((s) => s.id === seniority)] ?? 0;

/** Assuntos que já vêm marcados para o cargo e a senioridade. */
export const usualTopics = (role: Role, seniority: Seniority): string[] =>
  Object.keys(role.weights).filter((t) => weightOf(role, seniority, t) > 0);

/** Troca os assuntos sugeridos ao mudar cargo ou senioridade, sem desfazer o que a pessoa marcou ou desmarcou. */
export function switchTopics(marked: string[], before: string[], after: string[]): string[] {
  const added = marked.filter((t) => !before.includes(t));
  const removed = before.filter((t) => !marked.includes(t));
  return [...new Set([...after.filter((t) => !removed.includes(t)), ...added])];
}

export interface Match { topic: string; before: string; term: string; after: string }

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const AROUND = 50;

/** Assuntos citados em uma descrição de vaga, com o trecho em que cada um apareceu primeiro. */
export function findTopics(description: string, topics: Topic[]): Match[] {
  const chars = [...description.normalize('NFC').replace(/\s+/g, ' ').trim()];
  // Cada letra vira uma só, para que a posição encontrada valha no texto original.
  const search = chars.map((c) => { const p = plain(c); return p.length === 1 ? p : ' '; }).join('');
  return topics.flatMap((topic) => {
    const terms = topic.terms.map((t) => escape(plain(t))).sort((a, b) => b.length - a.length).join('|');
    const hit = new RegExp(`(?<![a-z0-9])(?:${terms})(?![a-z0-9])`).exec(search);
    if (!hit) return [];
    const end = hit.index + hit[0].length;
    const head = chars.slice(Math.max(0, hit.index - AROUND), hit.index).join('');
    const tail = chars.slice(end, end + AROUND).join('');
    return [{
      topic: topic.id,
      // Corta na palavra inteira quando o trecho não chega à ponta do texto.
      before: hit.index > AROUND ? `…${head.replace(/^\S*\s/, '')}` : head,
      term: chars.slice(hit.index, end).join(''),
      after: end + AROUND < chars.length ? `${tail.replace(/\s\S*$/, '')}…` : tail,
    }];
  });
}

/** Partes de uma história de experiência. */
export const STORY_PARTS = [
  { id: 'situation', title: 'Situação', help: 'Onde foi e o que estava acontecendo.' },
  { id: 'task', title: 'Tarefa', help: 'O que dependia de você.' },
  { id: 'action', title: 'Ação', help: 'O que você fez, passo a passo, e por quê.' },
  { id: 'result', title: 'Resultado', help: 'O que mudou, com um número se houver, e o que você aprendeu.' },
] as const;
export const storySchema = z.object({ id: z.string(), title: z.string(), situation: z.string(), task: z.string(), action: z.string(), result: z.string(), updatedAt: z.string() });
export type Story = z.infer<typeof storySchema>;
export const storyFilled = (s: Story) => STORY_PARTS.filter((p) => s[p.id].trim()).length;
export const storyTitle = (s: Story) => s.title.trim() || 'História sem nome';

/** Como a vaga aparece nas listas. */
export const jobTitle = (job: Job, role: Role) => job.name.trim() || `${role.title}, ${SENIORITIES.find((s) => s.id === job.seniority)!.title}`;
