import { z } from 'zod';
import { boardSchema } from '../domain/chart';
import { packedSchema } from '../domain/git/repo';
import { jobSchema, storySchema } from '../domain/interview';
import { notebookSchema } from '../domain/notebook';
import { dayKey } from '../domain/gamification';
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

const common = {
  app: z.literal('dada'),
  name: z.string(),
  xp: z.number().min(0),
  streak: z.object({ count: z.number(), best: z.number(), lastDay: z.string().nullable(), freezes: z.number() }),
  energy: z.object({ value: z.number(), updatedAt: z.number() }),
  activity: z.record(z.string(), z.number()),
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
};
const lesson = { times: z.number(), best: z.number(), at: z.string() };

/** Formato da versão 0.1 do programa. */
const v1Schema = z.object({ ...common, version: z.literal(1), lessons: z.record(z.string(), z.object(lesson)) });

const v2 = {
  ...common,
  lessons: z.record(z.string(), z.object({ ...lesson, firstAt: z.string() })),
  /** Segundos de estudo por dia e origem. */
  study: z.record(z.string(), z.record(z.string(), z.number().min(0))),
  studySince: z.string(),
  favorites: z.array(z.string()),
  goal: z.string().nullable(),
  tourDone: z.boolean(),
};

/** Formato da versão 0.2 do programa. */
const v2Schema = z.object({ ...v2, version: z.literal(2) });

const v3 = {
  ...v2,
  /** Desempenho nas variações por lição; o recente pesa mais. */
  practice: z.record(z.string(), z.object({ right: z.number(), wrong: z.number() })),
  /** XP de variações já recebido no dia. */
  practiceXp: z.object({ day: z.string(), xp: z.number() }),
  /** Desafios de treino. `at` é a primeira vez que resolveu; `seen`, se viu a solução antes disso. */
  solved: z.record(z.string(), z.object({ at: z.string().nullable(), seen: z.boolean() })).default({}),
  /** Consultas do ambiente de SQL, por base: as últimas, da mais nova para a mais antiga, e as salvas. */
  queries: z.record(z.string(), z.object({
    recent: z.array(z.object({ sql: z.string(), at: z.string() })),
    saved: z.array(z.object({ id: z.string(), name: z.string(), sql: z.string(), at: z.string() })),
  })).default({}),
  /** Painéis do ambiente de gráficos, do mais recente para o mais antigo. */
  boards: z.array(boardSchema).default([]),
};

/** Formato da versão 0.3 do programa. */
const v3Schema = z.object({ ...v3, version: z.literal(3) });

const v4 = {
  ...v3,
  /** Ponto de partida por trilha. As lições antes dele que não foram feitas estão dispensadas. */
  placements: z.record(z.string(), z.object({ lesson: z.string(), at: z.string(), from: z.enum(['triagem', 'escolha', 'inicio']) })),
  /** Lições que já foram liberadas. Só cresce, para que uma lição nova no meio da trilha não feche outra. */
  opened: z.array(z.string()),
  /** Primeira vez em que cada trilha foi concluída. Continua valendo quando ela ganha lições. */
  completed: z.record(z.string(), z.string()),
};

/** Formato da versão 0.4 do programa. */
const v4Schema = z.object({ ...v4, version: z.literal(4) });

const v5 = {
  ...v4,
  /** Repositório do treino livre de Git. Nulo até a primeira mudança. */
  repo: packedSchema.nullable(),
  /** Notebooks de Python: só o que a pessoa escreveu, sem resultados. */
  notebooks: z.array(notebookSchema),
};

/** Formato da versão 0.5 do programa. */
const v5Schema = z.object({ ...v5, version: z.literal(5) });

export const dataSchema = z.object({
  ...v5,
  version: z.literal(6),
  /** Vagas para as quais a pessoa se prepara, da mais recente para a mais antiga. */
  jobs: z.array(jobSchema),
  /** Resumos de entrevista já lidos, pelo assunto. */
  read: z.array(z.string()).default([]),
  /** Experiências para perguntas de comportamento, da mais nova para a mais antiga. */
  stories: z.array(storySchema).default([]),
  /** Último dia em que uma simulação completa rendeu XP. */
  interviewDay: z.string().default(''),
});

export type Data = z.infer<typeof dataSchema>;
export type Card = z.infer<typeof cardSchema>;
export type Deck = z.infer<typeof deckSchema>;

export function emptyData(now: Date): Data {
  return {
    app: 'dada',
    version: 6,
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
    study: {},
    studySince: dayKey(now),
    favorites: [],
    goal: null,
    tourDone: false,
    practice: {},
    practiceXp: { day: dayKey(now), xp: 0 },
    solved: {},
    queries: {},
    boards: [],
    placements: {},
    opened: [],
    completed: {},
    repo: null,
    notebooks: [],
    jobs: [],
    read: [],
    stories: [],
    interviewDay: '',
  };
}

type V2 = z.infer<typeof v2Schema>;
type V3 = z.infer<typeof v3Schema>;
type V4 = z.infer<typeof v4Schema>;
type V5 = z.infer<typeof v5Schema>;

function fromV1(old: z.infer<typeof v1Schema>, now: Date): V2 {
  const used = old.xp > 0 || [old.lessons, old.memory, old.activity, old.decks, old.cards, old.maps].some((x) => Object.keys(x).length > 0);
  return {
    ...old,
    version: 2,
    // A versão 1 só guardava a última conclusão: para lição refeita, a data é aproximada.
    lessons: Object.fromEntries(Object.entries(old.lessons).map(([id, l]) => [id, { ...l, firstAt: l.at }])),
    study: {},
    studySince: dayKey(now),
    favorites: [],
    goal: null,
    tourDone: used,
  };
}

const fromV2 = (old: V2, now: Date): V3 => ({ ...old, version: 3, practice: {}, practiceXp: { day: dayKey(now), xp: 0 }, solved: {}, queries: {}, boards: [] });

/** Lições da 0.3, na ordem em que ela as liberava. Não atualize: serve só para ler dados antigos. */
const LESSONS_V3: Record<string, string[]> = {
  bi: ['bi-indicadores', 'bi-graficos', 'bi-painel'],
  ciencia: ['ciencia-processo', 'ciencia-exploracao', 'ciencia-experimentos'],
  engenharia: ['engenharia-etl', 'engenharia-modelagem', 'engenharia-armazenamento', 'engenharia-orquestracao'],
  estatistica: ['estatistica-resumo', 'estatistica-normal', 'estatistica-testes'],
  fundamentos: ['fundamentos-formatos', 'fundamentos-oltp-olap', 'fundamentos-qualidade'],
  github: ['github-commits', 'github-branches', 'github-colaborar'],
  ml: ['ml-aprender', 'ml-overfitting', 'ml-avaliacao'],
  powerbi: ['powerbi-fluxo', 'powerbi-modelo', 'powerbi-contexto'],
  python: ['python-estruturas', 'python-pandas', 'python-limpeza'],
  sql: ['sql-select', 'sql-joins', 'sql-agrupar'],
};

function fromV3(old: V3): V4 {
  const opened: string[] = [];
  const completed: Record<string, string> = {};
  for (const [trail, ids] of Object.entries(LESSONS_V3)) {
    if (!ids.some((id) => id in old.lessons)) continue;
    opened.push(...ids.filter((id, i) => i === 0 || id in old.lessons || ids[i - 1]! in old.lessons));
    if (ids.every((id) => id in old.lessons)) completed[trail] = ids.map((id) => old.lessons[id]!.firstAt).sort().at(-1)!;
  }
  return { ...old, version: 4, placements: {}, opened, completed };
}

const fromV4 = (old: V4): V5 => ({ ...old, version: 5, repo: null, notebooks: [] });

const fromV5 = (old: V5): Data => ({ ...old, version: 6, jobs: [], read: [], stories: [], interviewDay: '' });

/** Lê e, se preciso, converte os dados; devolve null se não for um arquivo válido do Dada. */
export function parseData(text: string, now: Date): Data | null {
  try {
    const raw: unknown = JSON.parse(text);
    const v1 = v1Schema.safeParse(raw);
    const v2 = v2Schema.safeParse(v1.success ? fromV1(v1.data, now) : raw);
    const v3 = v3Schema.safeParse(v2.success ? fromV2(v2.data, now) : raw);
    const v4 = v4Schema.safeParse(v3.success ? fromV3(v3.data) : raw);
    const v5 = v5Schema.safeParse(v4.success ? fromV4(v4.data) : raw);
    const result = dataSchema.safeParse(v5.success ? fromV5(v5.data) : raw);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}
