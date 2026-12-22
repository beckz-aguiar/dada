import { create } from 'zustand';
import { trails } from '../content';
import { changeEnergy } from '../domain/gamification';
import type { MindMap } from '../domain/mindmap';
import { newMemory, review, type Grade } from '../domain/srs';
import { platform } from './platform';
import { award, finish, type Finish, type Outcome } from './progress';
import { emptyData, parseData, type Card, type Data, type Deck } from './schema';

export type Route =
  | { page: 'hoje' | 'trilhas' | 'revisar' | 'cartoes' | 'mapas' | 'perfil' }
  | { page: 'biblioteca'; search?: boolean }
  | { page: 'trilha'; id: string }
  | { page: 'licao'; id: string }
  | { page: 'explicacao'; id: string; step?: number }
  | { page: 'desafio'; id: string }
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
  go: (route: Route) => void;
  notify: (text: string, action?: Toast['action']) => void;
  dismiss: () => void;
  update: (fn: (d: Data) => Data) => void;
  finish: (f: Finish) => Outcome;
  loseEnergy: () => void;
  saveDeck: (deck: Deck) => void;
  removeDeck: (id: string) => void;
  saveCard: (card: Omit<Card, 'memory'>) => void;
  removeCard: (id: string) => void;
  gradeCard: (id: string, grade: Grade) => void;
  /** Cria o cartão no baralho indicado, criando o baralho se preciso. Devolve false se já existia. */
  keepCard: (deck: Deck, front: string, back: string) => boolean;
  saveMap: (map: MindMap) => void;
  removeMap: (id: string) => void;
  replaceAll: (data: Data) => void;
}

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
    go: (route) => set({ route }),
    notify: (text, action) => set({ toast: { id: Date.now(), text, action } }),
    dismiss: () => set({ toast: null }),
    update,
    finish: (f) => {
      const { data, outcome } = finish(get().data, trails, f, new Date());
      set({ data });
      return outcome;
    },
    loseEnergy: () => update((d) => (d.settings.energy ? { ...d, energy: changeEnergy(d.energy, -1, new Date()) } : d)),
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
    replaceAll: (data) => set({ data }),
  };
});

const serialize = () => JSON.stringify(useStore.getState().data);

export async function boot() {
  const { text, recovered } = await platform.load();
  let data = text === null ? null : parseData(text);
  let rescued = recovered;
  if (text !== null && !data) {
    // Lê como JSON, mas não segue o formato: isola e tenta a versão anterior.
    const previous = await platform.quarantine();
    data = previous === null ? null : parseData(previous);
    rescued = true;
  }
  useStore.setState({ ready: true, ...(data ? { data } : {}) });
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
  window.addEventListener('beforeunload', () => {
    if (timer !== undefined) platform.saveNow(serialize());
  });
}
