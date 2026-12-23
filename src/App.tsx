import { Flame, Moon, Search, Sun, User, Zap } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { currentEnergy, currentStreak } from './domain/gamification';
import { BoardsPage, ChartChallengesPage } from './features/ChartLists';
import { BasePage } from './features/Bases';
import { DeckPage, DecksPage, StudyPage } from './features/Cards';
import { dueKeys, HomePage } from './features/Home';
import { EvolutionPage } from './features/Evolution';
import { ChallengePage, ExplainPage, LessonPage } from './features/Lesson';
import { GitMissionsPage } from './features/GitMissions';
import { JobPage, JobsPage } from './features/Jobs';
import { LibraryPage } from './features/Library';
import { MapPage, MapsPage } from './features/Maps';
import { PlacementPage } from './features/Placement';
import { PrepPage, SummaryPage } from './features/Prep';
import { PracticePage } from './features/Practice';
import { ProfilePage } from './features/Profile';
import { NotebooksPage, PythonChallengesPage } from './features/Notebooks';
import { ReviewPage, ReviewSession } from './features/Review';
import { ReportPage, SimulationPage, SimulationsPage } from './features/Simulation';
import { SqlChallengesPage } from './features/SqlChallenges';
import { StoriesPage, StoryPage } from './features/Stories';
import { Tour } from './features/Tour';
import { TrailPage, TrailsPage } from './features/Trails';
import { useStore, type Route } from './store';
import { focusTitle } from './ui/bits';
import { Logo } from './ui/Brand';

// O editor e o motor de SQL são grandes: só carregam quando alguém entra no ambiente.
const SqlPage = lazy(() => import('./features/Sql').then((m) => ({ default: m.SqlPage })));
const SqlChallengePage = lazy(() => import('./features/Sql').then((m) => ({ default: m.SqlChallengePage })));
const ChartPage = lazy(() => import('./features/Charts').then((m) => ({ default: m.ChartPage })));
const ChartChallengePage = lazy(() => import('./features/Charts').then((m) => ({ default: m.ChartChallengePage })));
const BoardPage = lazy(() => import('./features/Charts').then((m) => ({ default: m.BoardPage })));

const PythonChallengePage = lazy(() => import('./features/PythonChallenge').then((m) => ({ default: m.PythonChallengePage })));
const NotebookPage = lazy(() => import('./features/Notebook').then((m) => ({ default: m.NotebookPage })));
const GitPage = lazy(() => import('./features/Git').then((m) => ({ default: m.GitPage })));
const GitMissionPage = lazy(() => import('./features/Git').then((m) => ({ default: m.GitMissionPage })));

const NAV = [
  { page: 'hoje', label: 'Hoje', also: [] },
  { page: 'trilhas', label: 'Minhas trilhas', also: ['trilha'] },
  { page: 'evolucao', label: 'Evolução', also: [] },
  { page: 'revisar', label: 'Treinos', also: ['base', 'sql', 'desafios-sql', 'desafio-sql', 'graficos', 'desafios-graficos', 'desafio-grafico', 'paineis', 'painel', 'git', 'missoes-git', 'missao-git', 'python', 'desafios-python', 'desafio-python', 'notebook', 'entrevistas', 'vaga', 'preparo', 'resumo', 'historias', 'historia', 'simulacoes', 'relatorio'] },
  { page: 'cartoes', label: 'Cartões', also: ['baralho'] },
  { page: 'mapas', label: 'Mapas', also: ['mapa'] },
  { page: 'biblioteca', label: 'Biblioteca', also: [] },
] as const;

const systemDark = matchMedia('(prefers-color-scheme: dark)');

function ThemeButton() {
  const theme = useStore((s) => s.data.settings.theme);
  const update = useStore((s) => s.update);
  const [system, setSystem] = useState(systemDark.matches);
  useEffect(() => {
    const onChange = () => setSystem(systemDark.matches);
    systemDark.addEventListener('change', onChange);
    return () => systemDark.removeEventListener('change', onChange);
  }, []);
  const dark = theme === 'auto' ? system : theme === 'dark';
  const label = dark ? 'Usar tema claro' : 'Usar tema escuro';
  return (
    <button className="icon-btn" aria-label={label} title={label} onClick={() => update((d) => ({ ...d, settings: { ...d.settings, theme: dark ? 'light' : 'dark' } }))}>
      {dark ? <Sun size={22} /> : <Moon size={22} />}
    </button>
  );
}

const initials = (name: string) => {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return [words[0], words.length > 1 ? words.at(-1) : undefined].map((w) => (w ? [...w][0] : '')).join('').toUpperCase();
};

function Screen({ route }: { route: Route }) {
  switch (route.page) {
    case 'hoje': return <HomePage />;
    case 'trilhas': return <TrailsPage />;
    case 'evolucao': return <EvolutionPage kind={route.kind} day={route.day} />;
    case 'trilha': return <TrailPage id={route.id} start={route.start} />;
    case 'triagem': return <PlacementPage id={route.id} />;
    case 'licao': return <LessonPage id={route.id} />;
    case 'explicacao': return <ExplainPage id={route.id} step={route.step} back={route.back} />;
    case 'treino': return <PracticePage id={route.id} round={route.round} />;
    case 'base': return <BasePage id={route.id} />;
    case 'sql': return <SqlPage id={route.id} />;
    case 'desafios-sql': return <SqlChallengesPage id={route.id} />;
    case 'desafio-sql': return <SqlChallengePage id={route.id} />;
    case 'graficos': return <ChartPage id={route.id} board={route.board} chart={route.chart} />;
    case 'desafios-graficos': return <ChartChallengesPage id={route.id} />;
    case 'desafio-grafico': return <ChartChallengePage id={route.id} />;
    case 'paineis': return <BoardsPage id={route.id} />;
    case 'painel': return <BoardPage id={route.id} />;
    case 'python': return <NotebooksPage id={route.id} />;
    case 'notebook': return <NotebookPage key={route.id} id={route.id} />;
    case 'desafios-python': return <PythonChallengesPage id={route.id} />;
    case 'desafio-python': return <PythonChallengePage key={route.id} id={route.id} />;
    case 'git': return <GitPage />;
    case 'missoes-git': return <GitMissionsPage />;
    case 'missao-git': return <GitMissionPage id={route.id} />;
    case 'entrevistas': return <JobsPage />;
    case 'vaga': return <JobPage id={route.id} draft={route.draft} />;
    case 'historias': return <StoriesPage />;
    case 'historia': return <StoryPage id={route.id} />;
    case 'simulacoes': return <SimulationsPage id={route.id} />;
    case 'simulacao': return <SimulationPage job={route.job} id={route.id} />;
    case 'relatorio': return <ReportPage job={route.job} id={route.id} outcome={route.outcome} />;
    case 'preparo': return <PrepPage id={route.id} />;
    case 'resumo': return <SummaryPage id={route.id} />;
    case 'desafio': return <ChallengePage id={route.id} />;
    case 'revisar': return <ReviewPage />;
    case 'sessao-revisao': return <ReviewSession free={route.free} />;
    case 'cartoes': return <DecksPage />;
    case 'baralho': return <DeckPage id={route.id} />;
    case 'estudar': return <StudyPage id={route.id} all={route.all} />;
    case 'mapas': return <MapsPage />;
    case 'mapa': return <MapPage id={route.id} />;
    case 'biblioteca': return <LibraryPage search={route.search} />;
    case 'perfil': return <ProfilePage />;
  }
}

let opened = false;
/** Trocar de tela apaga o botão que estava em foco. O título novo recebe o foco, para o teclado e o leitor de tela seguirem dali. */
function Arrival() {
  useEffect(() => {
    const first = !opened;
    opened = true;
    if (!first) focusTitle();
  }, []);
  return null;
}

/** Telas de foco escondem o menu. */
const FOCUS = new Set<Route['page']>(['licao', 'explicacao', 'desafio', 'treino', 'triagem', 'sessao-revisao', 'estudar', 'simulacao']);

export function App() {
  const { ready, data, route, go, toast, dismiss, saveError, tour } = useStore();
  const [, tick] = useState(0);
  // Energia, vencimentos e virada do dia dependem do relógio.
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 60_000); return () => clearInterval(t); }, []);
  useEffect(() => { document.documentElement.dataset.theme = data.settings.theme; }, [data.settings.theme]);
  useEffect(() => { if (!toast) return; const t = setTimeout(dismiss, toast.action ? 9000 : 6000); return () => clearTimeout(t); }, [toast, dismiss]);
  if (!ready) return null;
  const now = new Date();
  const due = dueKeys(data, now).length;
  const energy = currentEnergy(data.energy, now).value;
  const streak = currentStreak(data.streak, now);
  return (
    <div className={FOCUS.has(route.page) ? 'app focus' : 'app'}>
      {!FOCUS.has(route.page) && (
        <nav aria-label="Principal">
          <Logo height={29} />
          <div className="tabs">
            {NAV.map((n) => {
              const on = n.page === route.page || (n.also as readonly string[]).includes(route.page);
              return <button key={n.page} data-tab={n.page} aria-current={on ? 'page' : undefined} onClick={() => go({ page: n.page })}>{n.label}{n.page === 'revisar' && due > 0 && <em aria-label={`${due} para revisar`}>{due}</em>}</button>;
            })}
          </div>
          <div className="nav-side">
            <span className="stat" title="Dias seguidos"><Flame size={19} aria-hidden /> <b>{streak}</b><span className="sr"> dias seguidos</span></span>
            {data.settings.energy && <span className="stat" title="Energia: volta um ponto a cada 30 minutos ou por revisão"><Zap size={19} aria-hidden /> <b>{energy}</b><span className="sr"> de energia</span></span>}
            <ThemeButton />
            <button className="icon-btn" aria-label="Buscar conceito" title="Buscar conceito" onClick={() => go({ page: 'biblioteca', search: true })}><Search size={23} /></button>
            <button className="avatar" aria-label="Perfil" title="Perfil" aria-current={route.page === 'perfil' ? 'page' : undefined} onClick={() => go({ page: 'perfil' })}>{initials(data.name) || <User size={21} />}</button>
          </div>
        </nav>
      )}
      <div className="content" key={JSON.stringify(route)}><Suspense><Screen route={route} /><Arrival /></Suspense></div>
      {tour && <Tour />}
      {saveError && <div className="alert" role="alert">Não foi possível salvar. Verifique o espaço em disco e se a pasta de dados permite gravação. Seu progresso continua aberto e tentaremos de novo na próxima mudança.</div>}
      {toast && <div className="toast" role="status" key={toast.id}>{toast.text}{toast.action && <button onClick={() => { toast.action!.run(); dismiss(); }}>{toast.action.label}</button>}</div>}
    </div>
  );
}
