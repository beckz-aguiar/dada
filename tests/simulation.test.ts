import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { bank, findRole, roles, topics, trails } from '../src/content';
import { INTERVIEW_XP } from '../src/domain/gamification';
import { SENIORITIES, usualTopics, type Job, type Seniority } from '../src/domain/interview';
import { buildSimulation, caseSchema, cutShort, isComplete, isExpected, nextStep, patchAnswer, patchItem, practicePromptsSchema, progressOf, promptsOf, questionSchema, removedFrom, reportOf, reviewAnswer, toReinforce, type BuildInput, type Prompt, type Simulation } from '../src/domain/simulation';
import { finish } from '../src/store/progress';
import { emptyData, parseData } from '../src/store/schema';

const dir = new URL('../src/content/entrevista/perguntas/', import.meta.url);
const read = (name: string): unknown => parse(readFileSync(new URL(name, dir), 'utf8'));
const now = new Date(2026, 11, 22, 10);
const job = (role: string, seniority: Seniority, patch: Partial<Job> = {}): Job => ({
  id: 'v', role, seniority, name: '', company: '', date: null, topics: Object.fromEntries(usualTopics(findRole(role)!, seniority).map((t) => [t, 1])), skipped: [], note: '', archived: false, simulations: [], updatedAt: '', ...patch,
});
/** Sorteio repetível. */
const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
let count = 0;
const build = (j: Job, patch: Partial<BuildInput> = {}) => buildSimulation({ id: `s${++count}`, job: j, role: findRole(j.role)!, bank, jobs: [j], solved: () => false, scope: 'completa', guided: true, clock: true, now, random: seeded(7), ...patch });
const promptAt = (s: Simulation, item: number, part: number) => promptsOf(bank, s.items[item]!)![part]!;

/** Percorre a simulação inteira e devolve a ordem dos passos. */
function play(start: Simulation, { cover = 1, solve = true, unknown = false } = {}) {
  let s = start;
  const order: string[] = [];
  for (let step = nextStep(s, bank); step; step = nextStep(s, bank)) {
    order.push(`${step.kind}${step.item}${'part' in step ? `.${step.part}` : ''}`);
    if (order.length > 200) throw new Error('a simulação não termina');
    if (step.kind === 'solve') s = patchItem(s, step.item, { solved: solve, seen: s.guided && solve });
    else if (step.kind === 'solution') s = patchItem(s, step.item, { seen: true });
    else if (step.kind === 'ask') s = patchAnswer(s, step.item, step.part, { answered: true, unknown });
    else { const p = promptAt(s, step.item, step.part); s = reviewAnswer(s, step.item, step.part, p, p.points.flatMap((_, i) => (i < p.points.length * cover ? [i] : []))); }
  }
  return { s: { ...s, endedAt: now.toISOString() }, order };
}

describe('perguntas', () => {
  const files = readdirSync(dir).filter((f) => !['casos.yaml', 'pratica.yaml'].includes(f));
  const questions = files.flatMap((f) => read(f) as unknown[]);
  const cases = read('casos.yaml') as unknown[];
  it('seguem o esquema', () => {
    for (const q of questions) expect(questionSchema.safeParse(q).error?.issues ?? [], JSON.stringify(q).slice(0, 60)).toEqual([]);
    for (const c of cases) expect(caseSchema.safeParse(c).error?.issues ?? [], JSON.stringify(c).slice(0, 60)).toEqual([]);
    expect(practicePromptsSchema.safeParse(read('pratica.yaml')).error?.issues ?? []).toEqual([]);
    expect(bank.questions).toHaveLength(questions.length);
    expect(bank.cases).toHaveLength(cases.length);
  });
  it('o exemplo do guia de conteúdo também segue', () => {
    const guide = readFileSync(new URL('../docs/GUIA-DE-CONTEUDO.md', import.meta.url), 'utf8').replaceAll('\r', '');
    const yaml = guide.split('## Perguntas de entrevista')[1]!.match(/```yaml\n([\s\S]+?)```/)![1]!;
    expect(questionSchema.safeParse((parse(yaml) as unknown[])[0]).error?.issues ?? []).toEqual([]);
  });
  it('têm ids únicos, assuntos e cargos que existem', () => {
    const ids = [...bank.questions, ...bank.cases, ...bank.challenges].map((x) => x.id);
    expect(ids.filter((x, i) => ids.indexOf(x) !== i)).toEqual([]);
    const known = topics.map((t) => t.id);
    for (const t of [...bank.questions.flatMap((q) => q.topic ?? []), ...bank.cases.flatMap((c) => c.topics)]) expect(known).toContain(t);
    for (const r of [...bank.questions, ...bank.cases].flatMap((q) => q.roles ?? [])) expect(roles.map((x) => x.id)).toContain(r);
  });
  const prompts: [string, Prompt][] = [...bank.questions.flatMap((q): [string, Prompt][] => [[q.id, q], ...(q.then ? [[`${q.id}, continuação`, q.then] as [string, Prompt]] : [])]), ...bank.cases.flatMap((c) => c.steps.map((p): [string, Prompt] => [c.id, p])), ...Object.entries(bank.prompts).flatMap(([id, l]) => l.map((p): [string, Prompt] => [id, p]))];
  it('sempre esperam algo de cada senioridade e só cobram à parte quem recebe a pergunta', () => {
    for (const q of bank.questions) for (const s of q.seniorities) expect(q.points.filter((p) => isExpected(p, s)).length, `${q.id} ${s}`).toBeGreaterThanOrEqual(2);
    for (const x of [...bank.questions.map((q) => ({ ...q, all: [q, ...(q.then ? [q.then] : [])] })), ...bank.cases.map((c) => ({ ...c, all: c.steps }))]) {
      for (const p of x.all.flatMap((y) => y.points)) expect(x.seniorities.some((s) => isExpected(p, s)), `${x.id}: ponto que ninguém precisa cumprir`).toBe(true);
    }
  });
  it('não trazem dados pessoais e usam só a marcação da tela', () => {
    for (const [id, p] of prompts) {
      const text = JSON.stringify(p);
      expect(text, id).not.toMatch(/[\w.]+@[\w.]+\.\w+|\d{3}\.\d{3}\.\d{3}-\d{2}|\(\d{2}\)\s?9?\d{4}-?\d{4}|https?:/);
      expect(text.replace(/`[^`]*`/g, '').replaceAll('**', ''), id).not.toMatch(/[*`]/);
      for (const line of [p.ask, p.hint]) expect(line, id).not.toContain('\n');
    }
  });
  it('dão uma simulação completa a cada cargo e senioridade', () => {
    for (const r of roles) for (const { id } of SENIORITIES) {
      const s = build(job(r.id, id));
      expect(['conversa', 'conceitos', 'pratica', 'caso'].map((x) => s.items.filter((i) => i.round === x).length), `${r.id} ${id}`).toEqual([3, 4, 1, 1]);
      expect(new Set(s.items.map((i) => i.id)).size).toBe(9);
    }
  });
});

describe('três simulações seguidas', () => {
  // Engenharia de Analytics entra aqui quando o conjunto dela estiver completo.
  it.each(SENIORITIES.map((s) => s.id))('Analista de BI, %s, não repete nenhuma pergunta', (level) => {
    for (let n = 1; n <= 30; n++) {
      let j = job('analista-bi', level);
      const random = seeded(n);
      const asked: string[] = [];
      for (let k = 0; k < 3; k++) {
        const s = play(build(j, { random, guided: k % 2 === 0, now: new Date(2026, 11, 22 + k) }), { cover: k ? 0 : 1 }).s;
        expect(s.items).toHaveLength(9);
        asked.push(...s.items.flatMap((i) => [i.id, ...promptsOf(bank, i)!.map((p) => p.ask)]));
        j = { ...j, simulations: [s, ...j.simulations] };
      }
      const twice = asked.filter((x, i) => asked.indexOf(x) !== i);
      expect(twice, `sorteio ${n}`).toEqual([]);
    }
  });
  it('sobram perguntas para trocar de assunto na vaga de BI', () => {
    for (const { id } of SENIORITIES) {
      const fits = (q: { roles?: string[]; seniorities: Seniority[] }) => (!q.roles || q.roles.includes('analista-bi')) && q.seniorities.includes(id);
      const usual = usualTopics(findRole('analista-bi')!, id);
      expect(bank.questions.filter((q) => q.round === 'conversa' && fits(q)).length, id).toBeGreaterThanOrEqual(9);
      const concepts = bank.questions.filter((q) => q.topic && usual.includes(q.topic) && fits(q));
      expect(concepts.length, id).toBeGreaterThanOrEqual(12);
      // Todo assunto comum no cargo tem ao menos uma pergunta.
      expect(usual.filter((t) => !concepts.some((q) => q.topic === t)), id).toEqual([]);
      expect(bank.cases.filter((c) => fits(c) && c.topics.every((t) => usual.includes(t))).length, id).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('montagem', () => {
  it('respeita cargo, senioridade e assuntos da vaga', () => {
    for (let n = 1; n < 40; n++) {
      const j = job('engenharia-analytics', 'junior', { topics: { sql: 1, dbt: 0, qualidade: 1, modelagem: 1 } });
      for (const i of build(j, { random: seeded(n) }).items) {
        expect(i.topic === null || i.topic in j.topics).toBe(true);
        expect(i.kind).not.toBe('python');
        const q = bank.questions.find((x) => x.id === i.id) ?? bank.cases.find((x) => x.id === i.id);
        if (q) { expect(q.seniorities).toContain('junior'); expect(q.roles ?? ['engenharia-analytics']).toContain('engenharia-analytics'); }
      }
    }
  });
  it('cobra condução e decisão só da Sênior', () => {
    const has = (s: Seniority) => Array.from({ length: 20 }, (_, n) => build(job('engenharia-analytics', s), { random: seeded(n + 1) })).flatMap((x) => x.items).some((i) => i.id === 'conversa-conduzir-pessoas');
    expect([has('junior'), has('pleno'), has('senior')]).toEqual([false, false, true]);
  });
  it('abre com a apresentação e espalha os conceitos', () => {
    for (let n = 1; n < 20; n++) {
      const s = build(job('analista-bi', 'pleno'), { random: seeded(n) });
      expect(s.items[0]!.id).toBe('conversa-apresentacao');
      expect(new Set(s.items.filter((i) => i.round === 'conceitos').map((i) => i.topic)).size).toBeGreaterThanOrEqual(3);
    }
  });
  it('faz uma rodada só, com mais desafios na prática', () => {
    const s = build(job('analista-bi', 'pleno'), { scope: 'pratica' });
    expect(s.items.map((i) => i.round)).toEqual(['pratica', 'pratica']);
    expect(new Set(s.items.map((i) => i.id)).size).toBe(2);
  });
  it('sem assunto prático, deixa a prática de fora', () => {
    expect(build(job('analista-bi', 'pleno', { topics: { indicadores: 1 } })).items.some((i) => i.round === 'pratica')).toBe(false);
  });
  it('prefere desafio ainda não resolvido nos treinos', () => {
    const j = job('analista-bi', 'pleno', { topics: { sql: 1 } });
    const free = bank.challenges.find((c) => c.kind === 'sql' && c.level === 1)!.id;
    expect(build(j, { scope: 'pratica', solved: (id) => id !== free }).items[0]!.id).toBe(free);
  });
  it('não repete o que já foi visto, nem em outra vaga', () => {
    const j = job('analista-bi', 'pleno');
    const first = play(build(j)).s;
    const other = { ...j, id: 'outra', simulations: [first] };
    const second = build(j, { jobs: [j, other] });
    const seen = new Set(first.items.map((i) => i.id));
    expect(second.items.filter((i) => i.round === 'conceitos' || i.round === 'pratica' || i.round === 'caso').filter((i) => seen.has(i.id))).toEqual([]);
  });
  it('esgotadas, voltam as que precisam de reforço e depois as mais antigas', () => {
    const small = { ...bank, cases: bank.cases.slice(0, 1).flatMap((c) => ['um-a', 'um-b', 'um-c'].map((id) => ({ ...c, id }))) };
    const j = job('analista-bi', 'pleno');
    const old = (id: string, day: number, covered: number): Simulation => {
      const s = build(j, { bank: { ...small, cases: small.cases.filter((c) => c.id === id) }, scope: 'caso', now: new Date(2026, 10, day) });
      return patchAnswer(s, 0, 0, { answered: true, reviewed: true, covered, total: 4 });
    };
    const next = (simulations: Simulation[]) => build({ ...j, simulations }, { bank: small, scope: 'caso' }).items[0]!.id;
    const all = (simulations: Simulation[]) => build({ ...j, simulations }, { bank: small, scope: 'caso', jobs: [{ ...j, simulations }] }).items[0]!.id;
    expect(['um-a', 'um-b', 'um-c']).toContain(next([]));
    expect(all([old('um-a', 1, 4), old('um-b', 2, 4)])).toBe('um-c');
    expect(all([old('um-a', 1, 4), old('um-b', 2, 4), old('um-c', 3, 1)])).toBe('um-c');
    expect(all([old('um-b', 1, 4), old('um-a', 2, 4), old('um-c', 3, 4)])).toBe('um-b');
  });
  it('pergunta sorteada e não respondida continua nova', () => {
    const j = job('analista-bi', 'pleno');
    const s = build(j);
    expect(build({ ...j, simulations: [s] }, { jobs: [{ ...j, simulations: [s] }] }).items.map((i) => i.id)).toEqual(build(j).items.map((i) => i.id));
  });
});

describe('andamento', () => {
  const j = job('analista-bi', 'pleno');
  it('com orientação, compara cada resposta antes de seguir', () => {
    const { order } = play(build(j));
    expect(order.slice(0, 2)).toEqual(['ask0.0', 'review0.0']);
    order.forEach((x, i) => { if (x.startsWith('ask')) expect(order[i + 1]).toBe(x.replace('ask', 'review')); });
  });
  it('como na entrevista, só dá retorno no final', () => {
    const { order } = play(build(j, { guided: false }));
    const first = order.findIndex((x) => x.startsWith('review') || x.startsWith('solution'));
    expect(order.slice(first).every((x) => x.startsWith('review') || x.startsWith('solution'))).toBe(true);
    // O desafio também volta no final, certo ou errado.
    expect(order.filter((x) => x.startsWith('solution'))).toHaveLength(1);
  });
  it('sem resolver, mostra a solução; com orientação, não pede explicação', () => {
    const at = build(j).items.findIndex((i) => i.round === 'pratica');
    const guided = play(build(j), { solve: false }).order;
    expect(guided).toContain(`solution${at}`);
    expect(guided).not.toContain(`ask${at}.0`);
    expect(play(build(j)).order).not.toContain(`solution${at}`);
    expect(play(build(j, { guided: false }), { solve: false }).order).toContain(`ask${at}.0`);
  });
  it('o tempo só existe como na entrevista', () => {
    expect(build(j).clock).toBe(false);
    expect(build(j, { guided: false }).clock).toBe(true);
    const items = (clock: boolean) => build(j, { guided: false, clock }).items.map((i) => i.id);
    expect(items(true)).toEqual(items(false));
  });
  it('continua de onde parou depois de fechar o programa', () => {
    const s = patchAnswer(build(j, { guided: false }), 0, 0, { text: 'Olá', answered: true });
    const data = { ...emptyData(now), jobs: [{ ...j, simulations: [s] }] };
    const back = parseData(JSON.stringify(data), now)!;
    expect(back).toEqual(data);
    expect(nextStep(back.jobs[0]!.simulations[0]!, bank)).toEqual(nextStep(s, bank));
    expect(progressOf(s, bank).done).toBe(1);
  });
  it('encerrar cedo leva só ao retorno do que foi respondido', () => {
    const s = build(j, { guided: false });
    expect(cutShort(s)).toBeNull();
    const cut = cutShort(patchAnswer(s, 0, 0, { answered: true }))!;
    expect(play(cut).order).toEqual(['review0.0']);
    expect(isComplete(cut)).toBe(false);
  });
  it('pula com aviso o que saiu do Dada', () => {
    const s = build(j);
    const less = { ...bank, questions: bank.questions.filter((q) => q.id !== s.items[0]!.id) };
    expect(removedFrom(s, less)).toBe(1);
    expect(nextStep(s, less)).toMatchObject({ item: 1 });
  });
});

describe('relatório', () => {
  const j = job('analista-bi', 'pleno');
  it('separa o que foi corrigido do que a pessoa avaliou', () => {
    const { s } = play(build(j), { solve: false });
    const practice = s.items.find((i) => i.round === 'pratica')!;
    const r = reportOf(s).find((x) => x.topic === practice.topic)!;
    expect([r.solved, r.tried, r.weak]).toEqual([0, 1, true]);
    expect(reportOf(s).filter((x) => x.topic !== practice.topic).every((x) => !x.weak && x.covered === x.total)).toBe(true);
  });
  it('avisa quando houve uma pergunta só', () => {
    const r = reportOf(play(build(j)).s);
    expect(r.find((x) => x.topic === null)).toMatchObject({ questions: 3, early: false });
    for (const x of r) expect(x.early).toBe(x.questions === 1);
  });
  it('"Não sei" não marca pontos, mesmo que venham', () => {
    const s = patchAnswer(build(j), 0, 0, { answered: true, unknown: true });
    expect(reviewAnswer(s, 0, 0, promptAt(s, 0, 0), [0, 1]).items[0]!.answers[0]).toMatchObject({ points: [], covered: 0 });
  });
  it('ponto acima da senioridade não pesa contra nem a favor', () => {
    const s = build(job('analista-bi', 'junior'));
    const p: Prompt = { ask: 'a', hint: 'b', minutes: 1, points: ['x', 'y', { text: 'z', from: 'senior' }], example: 'c', slips: ['d'] };
    expect(reviewAnswer(s, 0, 0, p, [2]).items[0]!.answers[0]).toMatchObject({ points: [2], covered: 0, total: 2 });
  });
  it('oferece ao preparo só o que a pessoa disse dominar ou tirou', () => {
    const { s } = play(build(j), { cover: 0 });
    const weak = reportOf(s).flatMap((r) => (r.weak && r.topic ? [r.topic] : []));
    expect(toReinforce(s, j)).toEqual([]);
    expect(toReinforce(s, { ...j, topics: { ...j.topics, [weak[0]!]: 3 }, skipped: [weak[1]!] }).sort()).toEqual([weak[0], weak[1]].sort());
  });
});

describe('XP da entrevista', () => {
  const at = (h: number, day = 22) => new Date(2026, 11, day, h);
  it('vale na primeira completa do dia, sem depender da energia nem gastá-la', () => {
    const start = { ...emptyData(at(8)), energy: { value: 0, updatedAt: at(8).getTime() } };
    const a = finish(start, trails, { kind: 'interview', full: true }, at(8));
    expect([a.outcome.xp, a.data.energy, a.data.streak.count, a.data.solved]).toEqual([INTERVIEW_XP, start.energy, 1, {}]);
    const b = finish(a.data, trails, { kind: 'interview', full: true }, at(20));
    expect([b.outcome.xp, b.data.xp]).toEqual([0, INTERVIEW_XP]);
    expect(finish(b.data, trails, { kind: 'interview', full: true }, at(8, 23)).outcome.xp).toBe(INTERVIEW_XP);
  });
  it('rodada conta o dia, sem XP e sem gastar a vez da completa', () => {
    const a = finish(emptyData(at(8)), trails, { kind: 'interview', full: false }, at(8));
    expect([a.outcome.xp, a.data.activity, a.data.interviewDay]).toEqual([0, { '2026-12-22': 0 }, '']);
  });
});
