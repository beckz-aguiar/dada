import { describe, expect, it } from 'vitest';
import { act, blocked, guide, MAX, SCENES, START, type Action } from '../src/widgets/git-model';

const play = (...a: Action[]) => a.reduce(act, START);

describe('visual da lição de branches', () => {
  it('criar branch e trocar não criam commit, e o texto diz isso', () => {
    const r = act(START, 'branch');
    expect([r.commits.length, r.tips, r.head]).toEqual([1, { main: 0, ideia: 0 }, 'ideia']);
    expect(r.text).toMatch(/Não há bolinha nova/);
    expect(act(r, 'swap').commits).toHaveLength(1);
  });

  it('o passo a passo leva ao merge e só sugere o que é possível', () => {
    let r = START;
    const seen: string[] = [];
    for (let g = guide(r); g; g = guide(r)) { expect(blocked(r, g.action)).toBeNull(); seen.push(`${g.step} ${g.action}`); r = act(r, g.action); }
    expect(seen).toEqual(['1 branch', '2 commit', '3 swap', '3 commit', '4 merge']);
    expect(r.commits.at(-1)).toEqual({ n: 3, branch: 'main', parents: [2, 1] });
    expect(r.tips).toEqual({ main: 3, ideia: 1 });
  });

  it('todo caminho livre tem um próximo passo possível ou termina', () => {
    const walk = (r: typeof START, depth: number) => {
      const g = guide(r);
      if (g && r.commits.length < MAX) expect(blocked(r, g.action), JSON.stringify(r)).toBeNull();
      if (depth > 0) for (const a of ['commit', 'branch', 'swap', 'merge'] as const) if (!blocked(r, a)) walk(act(r, a), depth - 1);
    };
    walk(START, 8);
  });

  it('ação impossível explica o motivo e não muda nada', () => {
    expect(act(START, 'merge')).toBe(START);
    expect(blocked(START, 'swap')).toMatch(/Crie a branch ideia/);
    expect(blocked(play('branch', 'swap'), 'merge')).toMatch(/commit novo na ideia/);
    expect(blocked(play('branch', 'commit'), 'merge')).toMatch(/Vá para a main/);
    expect(blocked(play(...Array<Action>(MAX).fill('commit')), 'commit')).toMatch(/Recomeçar/);
  });

  it('só avisa que o Git dispensaria o merge quando a main estava parada', () => {
    const [idea, both, after] = SCENES.map((s) => s.repo);
    expect(act(idea!, 'merge').text).toMatch(/sem o --no-ff/);
    expect(act(both!, 'merge').text).not.toMatch(/sem o --no-ff/);
    expect(blocked(after!, 'merge')).toMatch(/já tem tudo/);
    // Segunda rodada: a ideia parte de antes do merge, então a main andou
    expect(act(act(act(act(after!, 'swap'), 'commit'), 'swap'), 'merge').text).not.toMatch(/sem o --no-ff/);
  });
});
