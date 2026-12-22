// O repositório pequeno da lição de branches: o que cada ação faz, por que às vezes não dá e qual é o próximo passo.
export type Branch = 'main' | 'ideia';
export type Action = 'commit' | 'branch' | 'swap' | 'merge';
export interface Commit { n: number; branch: Branch; parents: number[] }
type Step = 'branch' | 'idea' | 'main' | 'merge';
export interface Repo { commits: Commit[]; tips: { main: number; ideia?: number }; head: Branch; log: string; text: string; done: Step[] }

export const START: Repo = {
  commits: [{ n: 0, branch: 'main', parents: [] }],
  tips: { main: 0 },
  head: 'main',
  log: 'git init',
  text: 'O projeto tem um commit, o C0, e a etiqueta main aponta para ele.',
  done: [],
};
export const MAX = 9;

const mark = (r: Repo, ...steps: Step[]): Step[] => [...new Set([...r.done, ...steps])];
/** A ideia tem commit que a main ainda não recebeu. */
export function pending(r: Repo): boolean {
  const { ideia } = r.tips;
  return ideia !== undefined && r.commits[ideia]!.branch === 'ideia' && !r.commits.some((c) => c.branch === 'main' && c.parents.includes(ideia));
}

/** Por que a ação não está disponível, com o que fazer. Nulo quando dá. */
export function blocked(r: Repo, action: Action): string | null {
  const full = r.commits.length >= MAX;
  if (action === 'branch') return r.tips.ideia === undefined ? null : 'A branch ideia já existe. Este desenho usa só duas, para caber na tela.';
  if (action === 'swap') return r.tips.ideia === undefined ? 'Só existe a main. Crie a branch ideia primeiro, para ter para onde ir.' : null;
  if (full) return 'O desenho chegou ao limite de commits. Use Recomeçar para tentar outro caminho.';
  if (action === 'commit') return null;
  if (r.tips.ideia === undefined) return 'Ainda não há o que juntar. Crie a branch ideia e faça um commit nela.';
  if (!pending(r)) return 'A main já tem tudo o que está na ideia. Faça um commit novo na ideia para ter o que juntar.';
  return r.head === 'main' ? null : 'O merge traz o trabalho para a branch em que você está. Vá para a main e junte a ideia de lá.';
}

export function act(r: Repo, action: Action): Repo {
  const n = r.commits.length;
  const { main, ideia } = r.tips;
  if (blocked(r, action)) return r;
  if (action === 'branch') return { ...r, tips: { ...r.tips, ideia: main }, head: 'ideia', log: 'git switch -c ideia', done: mark(r, 'branch'), text: `Surgiu a etiqueta ideia, presa ao C${main}, o mesmo commit da main. Não há bolinha nova porque nada foi salvo ainda. Você já está na ideia: o próximo commit entra na linha de baixo.` };
  if (action === 'swap') {
    const head = r.head === 'main' ? 'ideia' : 'main';
    return { ...r, head, log: `git switch ${head}`, text: `Agora você está na ${head}, e o próximo commit entra nela. Nenhuma bolinha mudou. Na vida real, os arquivos da pasta passariam a mostrar a versão da ${head}.` };
  }
  if (action === 'commit') {
    const from = r.tips[r.head]!;
    const other = ideia === undefined ? '' : ` A etiqueta ${r.head === 'main' ? 'ideia' : 'main'} ficou onde estava.`;
    return { ...r, commits: [...r.commits, { n, branch: r.head, parents: [from] }], tips: { ...r.tips, [r.head]: n }, log: 'git commit -m "nova mudança"', done: r.head === 'ideia' ? mark(r, 'idea') : ideia !== undefined ? mark(r, 'main') : r.done, text: `Nasceu o C${n}, ligado ao C${from}, e a etiqueta ${r.head} andou até ele.${other}` };
  }
  // Sem commit novo na main desde a separação, o Git nem precisaria de um commit de merge.
  let root = ideia!;
  while (r.commits[root]!.branch === 'ideia') root = r.commits[root]!.parents[0]!;
  const straight = root === main;
  return {
    ...r, commits: [...r.commits, { n, branch: 'main', parents: [main, ideia!] }], tips: { ...r.tips, main: n }, log: 'git merge --no-ff ideia', done: mark(r, 'merge'),
    text: `Nasceu o C${n}, um commit de merge. Duas linhas chegam nele: a do C${main}, da main, e a do C${ideia}, da ideia. A etiqueta ideia continua no C${ideia}.${straight ? ' Como a main estava parada, sem o --no-ff o Git só levaria a etiqueta main até o fim da ideia, sem criar bolinha.' : ''}`,
  };
}

export const STEPS = 4;
export interface Guide { step: number; action: Action; title: string; text: string }
/** Próximo passo do ciclo completo. Nulo quando terminou. */
export function guide(r: Repo): Guide | null {
  const at = (step: number, action: Action, title: string, text: string): Guide => ({ step, action, title, text });
  const has = (s: Step) => r.done.includes(s);
  if (!has('branch')) return at(1, 'branch', 'Crie a branch ideia', 'Repare que não aparece bolinha nova. Bolinha é commit, e você ainda não salvou nada. Aparece só uma etiqueta.');
  if (!has('idea')) return r.head === 'ideia' ? at(2, 'commit', 'Faça um commit na ideia', 'Agora sim nasce uma bolinha, na linha de baixo. A main fica parada.') : at(2, 'swap', 'Vá para a ideia', 'O commit entra sempre na branch em que você está.');
  if (!has('main') && !has('merge')) return r.head === 'main' ? at(3, 'commit', 'Faça um commit na main', 'É como se um colega trabalhasse na main enquanto você testava sua ideia. As duas linhas se separam.') : at(3, 'swap', 'Volte para a main', 'Trocar de branch só muda onde entra o próximo commit. Nenhuma bolinha aparece.');
  if (!has('merge')) return r.head === 'main' ? at(4, 'merge', 'Junte a ideia na main', 'O merge cria uma bolinha em que chegam duas linhas, uma de cada branch.') : at(4, 'swap', 'Volte para a main', 'O merge traz o trabalho para a branch em que você está.');
  return null;
}

const play = (...actions: Action[]) => actions.reduce(act, START);
const scene = (title: string, text: string, ...actions: Action[]) => ({ title, repo: { ...play(...actions), log: 'git log --graph', text } });
/** Situações prontas, cada uma com algo para testar. */
export const SCENES = [
  scene('Só a ideia andou', 'A ideia tem dois commits, e a main está parada. Junte a ideia na main e leia o que o Git faria sem criar bolinha.', 'branch', 'commit', 'commit', 'swap'),
  scene('As duas andaram', 'Cada branch tem um commit que a outra não tem. Junte a ideia na main e veja as duas linhas se encontrarem.', 'branch', 'commit', 'swap', 'commit'),
  scene('Depois do merge', 'A ideia já foi juntada, mas a etiqueta dela continua lá. Vá para a ideia, faça outro commit e veja que a main não o recebe até um novo merge.', 'branch', 'commit', 'swap', 'commit', 'merge'),
];
