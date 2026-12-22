import { create } from 'zustand';
import { trails } from '../content';
import { changeEnergy } from '../domain/gamification';
import type { PeriodKind } from '../domain/evolution';
import type { Board } from '../domain/chart';
import type { Job, JobDraft } from '../domain/interview';
import type { Simulation } from '../domain/simulation-data';
import type { MindMap } from '../domain/mindmap';
import { newMemory, review, type Grade } from '../domain/srs';
import { addStudy } from '../domain/study';
import { platform } from './platform';
import { award, finish, place, type Finish, type Outcome } from './progress';
import { emptyData, parseData, type Card, type Data, type Deck } from './schema';

export type Route =
  | { page: 'hoje' | 'trilhas' | 'revisar' | 'cartoes' | 'mapas' | 'perfil' }
  | { page: 'biblioteca'; search?: boolean }
  /** `start` leva o foco ao ponto de partida. */
  | { page: 'trilha'; id: string; start?: boolean }
  | { page: 'triagem'; id: string }
  | { page: 'licao'; id: string }
  | { page: 'evolucao'; kind?: PeriodKind; day?: string }
  | { page: 'explicacao'; id: string; step?: number; back?: Route }
  | { page: 'desafio'; id: string }
  /** `round` recomeça com outro sorteio. */
  | { page: 'treino'; id: string; round?: number }
  | { page: 'base'; id: string }
  /** Ambiente de SQL: consulta livre e lista de desafios da base, e um desafio. */
  | { page: 'sql' | 'desafios-sql'; id: string }
  | { page: 'desafio-sql'; id: string }
  /** Ambiente de gráficos. `board` e `chart` editam um gráfico que já está em um painel. */
  | { page: 'graficos'; id: string; board?: string; chart?: string }
  | { page: 'desafios-graficos' | 'paineis'; id: string }
  | { page: 'desafio-grafico' | 'painel'; id: string }
  /** Treino de Git: repositório livre, lista de missões e uma missão. */
  | { page: 'git' | 'missoes-git' }
  | { page: 'missao-git'; id: string }
  /** Notebooks e desafios de Python da base, um notebook e um desafio. */
  | { page: 'python' | 'desafios-python'; id: string }
  | { page: 'notebook' | 'desafio-python'; id: string }
  /** Vagas cadastradas e o formulário. `draft` retoma o que não foi salvo. */
  | { page: 'entrevistas' | 'historias' }
  | { page: 'historia'; id: string }
  | { page: 'vaga'; id?: string; draft?: JobDraft }
  /** Trilha de preparo de uma vaga e resumo de um assunto. */
  | { page: 'preparo' | 'resumo'; id: string }
  /** Simulações de uma vaga, uma simulação em andamento e o relatório de uma terminada. */
  | { page: 'simulacoes'; id: string }
  | { page: 'simulacao'; job: string; id: string }
  | { page: 'relatorio'; job: string; id: string; outcome?: Outcome }
  | { page: 'sessao-revisao'; free?: boolean }
  | { page: 'baralho'; id: string }
  | { page: 'estudar'; id: string | null; all?: boolean }
  | { page: 'mapa'; id: string };

export interface Toast {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}

interface State {
  ready: boolean;
  data: Data;
  route: Route;
  toast: Toast | null;
  saveError: boolean;
  tour: boolean;
  /** Vaga cujo preparo levou à tela atual, para saber aonde voltar. */
  fromPrep: string | null;
  go: (route: Route) => void;
  notify: (text: string, action?: Toast['action']) => void;
  dismiss: () => void;
  update: (fn: (d: Data) => Data) => void;
  finish: (f: Finish) => Outcome;
  loseEnergy: () => void;
  addStudy: (source: string, msByDay: Record<string, number>) => void;
  toggleFavorite: (trailId: string) => void;
  place: (trailId: string, lesson: string, from: Data['placements'][string]['from']) => void;
  openTour: () => void;
  endTour: () => void;
  saveDeck: (deck: Deck) => void;
  removeDeck: (id: string) => void;
  saveCard: (card: Omit<Card, 'memory'>) => void;
  removeCard: (id: string) => void;
  gradeCard: (id: string, grade: Grade) => void;
  /** Cria o cartão no baralho indicado, criando o baralho se preciso. Devolve false se já existia. */
  keepCard: (deck: Deck, front: string, back: string) => boolean;
  saveMap: (map: MindMap) => void;
  removeMap: (id: string) => void;
  saveBoard: (board: Omit<Board, 'updatedAt'>) => void;
  removeBoard: (id: string) => void;
  saveJob: (job: Job) => void;
  removeJob: (id: string) => void;
  /** Nulo descarta a simulação. */
  changeSimulation: (job: string, id: string, fn: (s: Simulation) => Simulation | null) => void;
  replaceAll: (data: Data) => void;
}

/** Telas que o preparo abre, e as que ficam dentro delas. As outras esquecem o caminho de volta. */
const FROM_PREP = new Set<Route['page']>(['licao', 'resumo', 'sql', 'desafios-sql', 'desafio-sql', 'graficos', 'desafios-graficos', 'desafio-grafico', 'paineis', 'painel', 'python', 'desafios-python', 'desafio-python', 'notebook', 'git', 'missoes-git', 'missao-git']);

export const uid = () => crypto.randomUUID();

export const useStore = create<State>()((set, get) => {
  const update = (fn: (d: Data) => Data) => set((s) => ({ data: fn(s.data) }));
  /** Para mudanças que podem render conquista fora de uma sessão. */
  const updateAndAward = (fn: (d: Data) => Data) => {
    const { data, earned } = award(fn(get().data), trails, new Date());
    set({ data });
    if (earned.length) get().notify('Nova conquista! Veja no seu perfil.');
  };
  return {
    ready: false,
    data: emptyData(new Date()),
    route: { page: 'hoje' },
    toast: null,
    saveError: false,
    tour: false,
    fromPrep: null,
    go: (route) => set((s) => ({ route, fromPrep: route.page === 'preparo' ? route.id : route.page === 'relatorio' ? route.job : FROM_PREP.has(route.page) ? s.fromPrep : null })),
    notify: (text, action) => set({ toast: { id: Date.now(), text, action } }),
    dismiss: () => set({ toast: null }),
    update,
    finish: (f) => {
      const { data, outcome } = finish(get().data, trails, f, new Date());
      set({ data });
      return outcome;
    },
    loseEnergy: () => update((d) => (d.settings.energy ? { ...d, energy: changeEnergy(d.energy, -1, new Date()) } : d)),
    addStudy: (source, msByDay) => update((d) => ({ ...d, study: addStudy(d.study, source, msByDay) })),
    toggleFavorite: (id) => update((d) => ({ ...d, favorites: d.favorites.includes(id) ? d.favorites.filter((x) => x !== id) : [...d.favorites, id] })),
    place: (id, lesson, from) => updateAndAward((d) => place(d, trails.find((t) => t.id === id)!, lesson, from, new Date())),
    openTour: () => set({ tour: true, route: { page: 'hoje' } }),
    endTour: () => set((s) => ({ tour: false, data: { ...s.data, tourDone: true } })),
    saveDeck: (deck) =>
      update((d) => ({
        ...d,
        decks: d.decks.some((x) => x.id === deck.id) ? d.decks.map((x) => (x.id === deck.id ? deck : x)) : [...d.decks, deck],
      })),
    removeDeck: (id) => update((d) => ({ ...d, decks: d.decks.filter((x) => x.id !== id), cards: d.cards.filter((c) => c.deckId !== id) })),
    saveCard: (card) =>
      updateAndAward((d) => {
        const old = d.cards.find((c) => c.id === card.id);
        const next = { ...card, memory: old?.memory ?? newMemory(new Date()) };
        return { ...d, cards: old ? d.cards.map((c) => (c.id === card.id ? next : c)) : [...d.cards, next] };
      }),
    removeCard: (id) => update((d) => ({ ...d, cards: d.cards.filter((c) => c.id !== id) })),
    gradeCard: (id, grade) =>
      update((d) => ({ ...d, cards: d.cards.map((c) => (c.id === id ? { ...c, memory: review(c.memory, grade, new Date()) } : c)) })),
    keepCard: (deck, front, back) => {
      const { data } = get();
      if (data.cards.some((c) => c.deckId === deck.id && c.front === front)) return false;
      if (!data.decks.some((x) => x.id === deck.id)) get().saveDeck(deck);
      get().saveCard({ id: uid(), deckId: deck.id, front, back, hint: '', color: deck.color, icon: deck.icon });
      return true;
    },
    saveMap: (map) =>
      updateAndAward((d) => ({ ...d, maps: d.maps.some((m) => m.id === map.id) ? d.maps.map((m) => (m.id === map.id ? map : m)) : [map, ...d.maps] })),
    removeMap: (id) => update((d) => ({ ...d, maps: d.maps.filter((m) => m.id !== id) })),
    saveBoard: (board) => update((d) => {
      const next = { ...board, updatedAt: new Date().toISOString() };
      return { ...d, boards: d.boards.some((b) => b.id === board.id) ? d.boards.map((b) => (b.id === board.id ? next : b)) : [next, ...d.boards] };
    }),
    removeBoard: (id) => update((d) => ({ ...d, boards: d.boards.filter((b) => b.id !== id) })),
    saveJob: (job) => update((d) => ({ ...d, jobs: d.jobs.some((j) => j.id === job.id) ? d.jobs.map((j) => (j.id === job.id ? job : j)) : [job, ...d.jobs] })),
    removeJob: (id) => update((d) => ({ ...d, jobs: d.jobs.filter((j) => j.id !== id) })),
    changeSimulation: (job, id, fn) => update((d) => ({ ...d, jobs: d.jobs.map((j) => (j.id === job ? { ...j, simulations: j.simulations.flatMap((s) => (s.id === id ? (fn(s) ?? []) : s)) } : j)) })),
    replaceAll: (data) => set(data.tourDone ? { data } : { data, tour: true, route: { page: 'hoje' } }),
  };
});

/** Chamados ao fechar a janela, antes da gravação final. */
export const beforeClose = new Set<() => void>();

const serialize = () => JSON.stringify(useStore.getState().data);

export async function boot() {
  const { text, recovered } = await platform.load();
  let data = text === null ? null : parseData(text, new Date());
  let rescued = recovered;
  if (text !== null && !data) {
    // Lê como JSON, mas não segue o formato: isola e tenta a versão anterior.
    const previous = await platform.quarantine();
    data = previous === null ? null : parseData(previous, new Date());
    rescued = true;
  }
  useStore.setState({ ready: true, tour: !data?.tourDone, ...(data ? { data } : {}) });
  if (rescued) {
    useStore.getState().notify(
      data
        ? 'O arquivo de dados estava com problema. Abrimos a versão anterior e guardamos o arquivo com defeito.'
        : 'Não foi possível ler seus dados. O arquivo foi guardado na pasta de dados e começamos do zero.',
    );
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  useStore.subscribe((s, prev) => {
    if (s.data === prev.data) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      platform.save(serialize()).then(
        () => useStore.getState().saveError && useStore.setState({ saveError: false }),
        () => useStore.setState({ saveError: true }),
      );
    }, 300);
  });
  // Convertido de um formato antigo: grava já, para fixar o dia em que o tempo começou a contar.
  if (data && text !== null && !rescued && (JSON.parse(text) as Data).version !== data.version) useStore.setState((s) => ({ data: { ...s.data } }));
  window.addEventListener('beforeunload', () => {
    for (const fn of beforeClose) fn();
    if (timer !== undefined) platform.saveNow(serialize());
  });
}
