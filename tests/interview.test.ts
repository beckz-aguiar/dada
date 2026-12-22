import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { findLesson, findRole, findTrail, roles, topics } from '../src/content';
import { findTopics, jobTitle, roleSchema, SENIORITIES, storyFilled, storyTitle, switchTopics, topicSchema, usualTopics, type Job } from '../src/domain/interview';
import { emptyData, parseData } from '../src/store/schema';

const read = (name: string): unknown => parse(readFileSync(new URL(`../src/content/entrevista/${name}`, import.meta.url), 'utf8'));
const now = new Date(2026, 11, 22, 10);
const bi = findRole('analista-bi')!;
const ae = findRole('engenharia-analytics')!;

describe('assuntos e cargos', () => {
  it('seguem o esquema', () => {
    for (const t of read('assuntos.yaml') as unknown[]) expect(topicSchema.safeParse(t).error?.issues ?? []).toEqual([]);
    for (const r of read('cargos.yaml') as unknown[]) expect(roleSchema.safeParse(r).error?.issues ?? []).toEqual([]);
  });
  it('os exemplos do guia de conteúdo também seguem', () => {
    const guide = readFileSync(new URL('../docs/GUIA-DE-CONTEUDO.md', import.meta.url), 'utf8').replaceAll('\r', '');
    const part = guide.split('## Cargos e assuntos de entrevista')[1]!.split('\n## ')[0]!;
    const [topic, role] = [...part.matchAll(/```yaml\n([\s\S]+?)```/g)].map((m) => (parse(m[1]!) as unknown[])[0]);
    expect(topicSchema.safeParse(topic).error?.issues ?? []).toEqual([]);
    expect(roleSchema.safeParse(role).error?.issues ?? []).toEqual([]);
  });
  it('têm ids únicos e apontam para o que existe', () => {
    const ids = topics.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(roles.map((r) => r.id)).size).toBe(roles.length);
    for (const t of topics) {
      for (const l of t.lessons) expect(findLesson(l), `${t.id}: ${l}`).toBeDefined();
      for (const n of t.needs) expect(ids, `${t.id} precisa de ${n}`).toContain(n);
    }
    for (const r of roles) for (const t of Object.keys(r.weights)) expect(ids, `${r.id}: ${t}`).toContain(t);
  });
  it('não têm dependência em círculo', () => {
    const visit = (id: string, path: string[]): void => {
      expect(path, `círculo em ${[...path, id].join(' > ')}`).not.toContain(id);
      for (const n of topics.find((t) => t.id === id)!.needs) visit(n, [...path, id]);
    };
    for (const t of topics) visit(t.id, []);
  });
  it('cobrem as trilhas das ferramentas por inteiro', () => {
    for (const id of ['sql', 'python', 'powerbi', 'github']) {
      const used = topics.flatMap((t) => t.lessons);
      for (const l of findTrail(id)!.lessons) expect(used, l.id).toContain(l.id);
    }
  });
  it('os resumos só usam a marcação que a tela mostra', () => {
    for (const t of topics) expect((t.summary ?? '').replaceAll('**', '').replace(/`[^`]*`/g, ''), t.id).not.toMatch(/[*`]/);
  });
  it('não repetem um termo em dois assuntos', () => {
    const all = topics.flatMap((t) => t.terms.map((x) => x.toLowerCase()));
    expect(all.filter((t, i) => all.indexOf(t) !== i)).toEqual([]);
  });
  it('só existem os arquivos conhecidos', () => {
    expect(readdirSync(new URL('../src/content/entrevista/', import.meta.url)).sort()).toEqual(['assuntos.yaml', 'cargos.yaml', 'perguntas']);
  });
  it('dão um caminho a cada cargo e senioridade', () => {
    for (const r of roles) for (const s of SENIORITIES) expect(usualTopics(r, s.id).length, `${r.id} ${s.id}`).toBeGreaterThanOrEqual(5);
    expect(usualTopics(bi, 'junior')).not.toContain('python');
    expect(usualTopics(bi, 'pleno')).toContain('python');
    expect(usualTopics(bi, 'senior')).not.toContain('excel');
    expect(usualTopics(ae, 'junior')).toContain('dbt');
  });
});

describe('troca de cargo ou senioridade', () => {
  it('mantém o que a pessoa marcou e desmarcou', () => {
    const before = usualTopics(bi, 'junior');
    const mine = [...before.filter((t) => t !== 'sql'), 'dbt'];
    const after = switchTopics(mine, before, usualTopics(bi, 'pleno'));
    expect(after).not.toContain('sql');
    expect(after).toContain('dbt');
    expect(after).toContain('nuvem');
    expect(new Set(after).size).toBe(after.length);
  });
  it('sem mudança da pessoa, traz só o que é comum no novo cargo', () => {
    expect(switchTopics(usualTopics(bi, 'pleno'), usualTopics(bi, 'pleno'), usualTopics(ae, 'pleno')).sort()).toEqual(usualTopics(ae, 'pleno').sort());
  });
});

describe('descrição colada', () => {
  const ids = (text: string) => findTopics(text, topics).map((m) => m.topic);
  it('reconhece as ferramentas e mostra o trecho', () => {
    const found = findTopics('Buscamos alguém com domínio de SQL,\n\nvivência em Power BI e noções de dbt.', topics);
    expect(found.map((m) => m.topic)).toEqual(['sql', 'powerbi', 'dbt']);
    expect(found[0]).toEqual({ topic: 'sql', before: 'Buscamos alguém com domínio de ', term: 'SQL', after: ', vivência em Power BI e noções de dbt.' });
  });
  it('ignora maiúsculas e acentos, dos dois lados', () => {
    expect(ids('ESTATISTICA e orquestraçao')).toEqual(['orquestracao', 'estatistica']);
    expect(ids('estatística'.normalize('NFD'))).toEqual(['estatistica']);
  });
  it('respeita o limite das palavras', () => {
    expect(ids('Excelente ambiente, NoSQL, digital, pythonista')).toEqual([]);
    expect(ids('Excel/VBA; (Python).')).toEqual(['python', 'excel']);
  });
  it('corta um trecho longo em palavra inteira', () => {
    const [m] = findTopics(`${'palavra '.repeat(30)}Python ${'depois '.repeat(30)}`, topics);
    expect(m!.before).toMatch(/^…(palavra )+$/);
    expect(m!.after).toMatch(/^( depois)+…$/);
    expect(m!.term).toBe('Python');
  });
  it('não desloca o trecho com símbolos e emoji', () => {
    expect(findTopics('🚀 ﬁm ½ İ Airflow aqui', topics)[0]).toMatchObject({ term: 'Airflow', after: ' aqui' });
  });
  it('texto sem termos, vazio ou enorme', () => {
    expect(ids('')).toEqual([]);
    expect(ids('Vaga de cozinha')).toEqual([]);
    expect(ids(`${'lorem ipsum '.repeat(50_000)} SQL`)).toEqual(['sql']);
  });
});

describe('vaga guardada', () => {
  const job: Job = { id: 'j', role: 'analista-bi', seniority: 'pleno', name: '', company: '', date: '2027-01-12', topics: { sql: 3, powerbi: null }, skipped: [], note: '', archived: false, simulations: [], updatedAt: now.toISOString() };
  it('volta igual do arquivo', () => {
    const data = { ...emptyData(now), jobs: [job] };
    expect(parseData(JSON.stringify(data), now)).toEqual(data);
  });
  it('recusa avaliação e data que não existem', () => {
    const bad = (patch: object) => parseData(JSON.stringify({ ...emptyData(now), jobs: [{ ...job, ...patch }] }), now);
    expect(bad({ topics: { sql: 4 } })).toBeNull();
    expect(bad({ date: '2027-02-31' })).toBeNull();
  });
  it('converte dados da 0.5 sem perder nada', () => {
    const { jobs: _, read: _r, stories: _s, interviewDay: _i, ...rest } = emptyData(now);
    const old = { ...rest, version: 5, xp: 40, notebooks: [{ id: 'n', name: 'N', base: 'loja', updatedAt: now.toISOString(), cells: [{ id: 'c', kind: 'code', text: '1' }] }] };
    expect(parseData(JSON.stringify(old), now)).toEqual({ ...old, version: 6, jobs: [], read: [], stories: [], interviewDay: '' });
  });
  it('história incompleta é aceita e contada', () => {
    const story = { id: 's', title: ' ', situation: 'a', task: '', action: ' ', result: 'b', updatedAt: '' };
    const data = { ...emptyData(now), stories: [story] };
    expect(parseData(JSON.stringify(data), now)).toEqual(data);
    expect([storyFilled(story), storyTitle(story)]).toEqual([2, 'História sem nome']);
  });
  it('usa o nome da pessoa ou o cargo como título', () => {
    expect(jobTitle(job, bi)).toBe('Analista de BI, Pleno');
    expect(jobTitle({ ...job, name: ' Vaga da Ana ' }, bi)).toBe('Vaga da Ana');
  });
});
