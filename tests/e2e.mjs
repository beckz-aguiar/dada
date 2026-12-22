// Teste de ponta a ponta no aplicativo real. Usa pasta de dados temporária.
// DADA_EXE=caminho.exe testa um executável empacotado em vez do código local.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron } from 'playwright-core';
import { parse } from 'yaml';

const SHOTS = 'test-results';
mkdirSync(SHOTS, { recursive: true });
const trails = readdirSync('src/content/trilhas').map((f) => parse(readFileSync(`src/content/trilhas/${f}`, 'utf8')));
const allLessons = trails.flatMap((t) => t.lessons.map((l) => ({ ...l, trail: t })));
const byQuestion = new Map(allLessons.flatMap((l) => l.exercises.map((e) => [e.q, e])));

async function open(dir, errors) {
  const exe = process.env.DADA_EXE;
  const app = await _electron.launch({ ...(exe ? { executablePath: exe } : { args: ['.'] }), env: { ...process.env, DADA_DATA_DIR: dir } });
  const page = await app.firstWindow();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
  await page.waitForSelector('nav');
  return { app, page };
}
const saved = (dir) => JSON.parse(readFileSync(join(dir, 'dada.json'), 'utf8'));
const nav = (page, name) => page.locator('nav').getByRole('button', { name }).click();
const exact = (scope, name) => scope.getByRole('button', { name, exact: true });

async function answer(page, right) {
  const q = (await page.locator('.exercise h1').textContent()).trim();
  const ex = byQuestion.get(q);
  assert(ex, `exercício não encontrado: ${q}`);
  const box = page.locator('.exercise');
  const byText = (sel, text) => box.locator(sel).filter({ has: page.getByText(text, { exact: true }) }).first();
  switch (ex.type) {
    case 'choice': await byText('.option', right ? ex.correct : ex.wrong[0]).click(); break;
    case 'multi': for (const o of right ? ex.correct : ex.wrong) await byText('.option', o).click(); break;
    case 'order': for (const o of right ? ex.items : [...ex.items].reverse()) await exact(box.locator('.bank'), o).click(); break;
    case 'spot': await box.locator('.spot button').nth(right ? ex.errorLine - 1 : ex.errorLine % ex.lines.length).click(); break;
    case 'match': {
      const rights = ex.pairs.map((p) => p[1]);
      if (!right) rights.push(rights.shift());
      for (const [i, [l]] of ex.pairs.entries()) { await byText('.match > div:first-child .option', l).click(); await byText('.match > div:last-child .option', rights[i]).click(); }
      break;
    }
    case 'fill': {
      const words = [...ex.text.matchAll(/\{\{(.+?)\}\}/g)].map((m) => m[1]);
      if (!right) words[0] = ex.extra[0];
      for (const w of words) await box.locator('.bank .chip:not(:disabled)').filter({ hasText: new RegExp(`^${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }).first().click();
      break;
    }
    case 'sort': {
      const groups = Object.keys(ex.groups);
      for (const [g, items] of Object.entries(ex.groups)) for (const item of items) {
        const row = box.getByRole('group', { name: item, exact: true });
        await exact(row, right ? g : groups[(groups.indexOf(g) + 1) % groups.length]).click();
      }
    }
  }
  await exact(page, 'Verificar').click();
  await page.locator(right ? 'footer.ok' : 'footer.bad').waitFor();
  return ex.type;
}

async function overflow(page, where) {
  const bad = await page.evaluate(() => [...document.querySelectorAll('.content, .session-body, .widget, .panel')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className));
  assert.deepEqual(bad, [], `rolagem horizontal em ${where}`);
}

/** Dados como a versão 0.1 gravava. */
const seedV1 = (theme) => ({ app: 'dada', version: 1, name: '', xp: 0, streak: { count: 0, best: 0, lastDay: null, freezes: 1 }, energy: { value: 5, updatedAt: Date.now() }, activity: {}, lessons: {}, challenges: {}, perfects: 0, reviews: 0, memory: {}, achievements: {}, decks: [], cards: [], maps: [], settings: { theme, energy: true, unlockAll: true, sound: false, dailyGoal: 30 } });

const pad = (n) => String(n).padStart(2, '0');
const key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const daysAgo = (n) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - n, 12); };
const seed = (theme) => ({ ...seedV1(theme), version: 2, study: {}, studySince: key(daysAgo(200)), favorites: [], goal: null, tourDone: true });
const skipTour = async (page) => { await page.locator('.tour').waitFor(); await page.keyboard.press('Escape'); await page.locator('.tour').waitFor({ state: 'detached' }); };

/** Na menor janela permitida, com os números mais largos, a barra precisa caber inteira. */
async function narrow() {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  const day = new Date();
  const lastDay = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
  const memory = Object.fromEntries([...allLessons].flatMap((l) => l.exercises.map((e) => [`${l.id}/${e.id}`, { stability: 1, dueAt: '2026-01-01T00:00:00.000Z' }])));
  writeFileSync(join(dir, 'dada.json'), JSON.stringify({ ...seedV1('light'), name: 'Maria Moura', streak: { count: 365, best: 365, lastDay, freezes: 0 }, memory }));
  const { app, page } = await open(dir, errors);
  await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; w.setSize(...w.getMinimumSize()); });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/14-janela-minima.png` });
  const measure = () => page.evaluate(() => {
    const box = (q) => document.querySelector(q).getBoundingClientRect();
    return { right: innerWidth - box('.avatar').right, gap: box('.nav-side').left - box('.tabs').right };
  });
  const fits = async (where) => { const f = await measure(); assert(f.right >= 0 && f.gap >= 4, `barra não cabe em ${where}: ${JSON.stringify(f)}`); };
  await fits('largura mínima');
  await overflow(page, 'janela mínima');
  await nav(page, 'Evolução');
  await overflow(page, 'Evolução na janela mínima');
  await page.screenshot({ path: `${SHOTS}/15-evolucao-minima.png` });
  for (const width of [940, 1000, 1001, 1100, 1101, 1180, 1240, 1241, 1280]) {
    await app.evaluate(({ BrowserWindow }, w) => BrowserWindow.getAllWindows()[0].setContentSize(w, 700), width);
    await page.waitForFunction((w) => Math.abs(innerWidth - w) <= 1, width);
    await fits(`${width} px`);
  }
  // Dados da 0.1: convertidos, com cópia do original e sem abrir o tour
  assert.equal(await page.locator('.tour').count(), 0);
  await app.close();
  const data = saved(dir);
  assert.equal(data.version, 2);
  assert.equal(data.streak.count, 365);
  assert.deepEqual(data.memory, memory);
  assert.equal(JSON.parse(readFileSync(join(dir, 'dada.v1.json'), 'utf8')).version, 1);
  assert.deepEqual(errors, []);
}

async function journey() {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  let { app, page } = await open(dir, errors);
  const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png` });
  // Tour: fechar no meio traz de volta; objetivo muda a sugestão; Esc encerra
  await page.getByText('Passo 1 de 7').waitFor();
  await shot('16-tour');
  await page.getByRole('button', { name: /^Ciência de dados e ML/ }).click();
  await exact(page, 'Avançar').click();
  await page.getByText('Passo 2 de 7').waitFor();
  await page.waitForTimeout(300);
  await shot('17-tour-aba');
  assert.equal(await page.locator('.tour-spot').evaluate((e) => getComputedStyle(e).backgroundColor), 'rgba(0, 0, 0, 0)', 'aba apresentada fica visível');
  await app.close();
  ({ app, page } = await open(dir, errors));
  await page.getByText('Passo 1 de 7').waitFor();
  for (let i = 0; i < 6; i++) await page.keyboard.press('Enter');
  await page.getByText('Nossa sugestão é a trilha Python para dados').waitFor();
  await shot('18-tour-fim');
  await exact(page, 'Voltar').click();
  await page.getByText('Passo 6 de 7').waitFor();
  for (let i = 0; i < 9; i++) { await page.keyboard.press('Tab'); assert(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement.closest('.tour')), 'foco preso no tour'); }
  await page.keyboard.press('Escape');
  await page.locator('.tour').waitFor({ state: 'detached' });
  await exact(page, 'Começar por Python para dados').waitFor();
  await shot('01-hoje-inicio');

  // Lição: explicação com visual, um erro que volta e resultado
  await nav(page, 'Minhas trilhas');
  await shot('02-trilhas');
  await page.locator('.trail-card').filter({ hasText: 'SQL' }).first().click();
  await shot('03-trilha');
  const sql = trails.find((t) => t.id === 'sql');
  await exact(page, sql.lessons[0].title).click();
  await exact(page, 'GROUP BY').click();
  await exact(page, 'Avançar').click();
  await page.getByRole('button', { name: 'Guardar cartão' }).click();
  await page.getByRole('button', { name: 'Guardado' }).waitFor();
  await exact(page, 'Ir para os exercícios').click();
  await answer(page, false);
  await shot('04-erro');
  await exact(page, 'Continuar').click();
  for (let i = 0; i < sql.lessons[0].exercises.length; i++) { await answer(page, true); if (i === 0) await shot('05-acerto'); await exact(page, 'Continuar').click(); }
  await page.getByText('Conquista: Primeiro commit').waitFor();
  await shot('06-resultado');
  await exact(page, 'Continuar').click();
  assert(await exact(page, sql.lessons[1].title).isEnabled(), 'segunda lição liberada');

  // Fechar logo após mudar não pode perder dados
  await nav(page, 'Perfil');
  await page.getByLabel('Como podemos chamar você?').fill('Teste');
  await app.close();
  const data = saved(dir);
  assert.equal(data.name, 'Teste');
  assert.equal(data.energy.value, 4);
  assert.equal(Object.keys(data.memory).length, sql.lessons[0].exercises.length);
  assert(data.lessons['sql-select'].best < 1);
  assert.equal(data.tourDone, true);
  assert(data.study[key(new Date())].sql > 0, 'tempo da lição gravado');
  ({ app, page } = await open(dir, errors));
  await page.getByText('Olá, Teste!').waitFor();
  assert.equal(await page.locator('.tour').count(), 0, 'tour não reabre');
  await nav(page, 'Perfil');
  await exact(page, 'Rever tour').click();
  await page.getByText('Passo 1 de 7').waitFor();
  await exact(page, 'Pular').click();
  await shot('07-hoje-depois');

  await nav(page, 'Exercícios');
  await exact(page, 'Treino livre').click();
  for (let i = 0; i < sql.lessons[0].exercises.length; i++) { await answer(page, true); await exact(page, 'Continuar').click(); }
  await page.getByText('Sem nenhum erro!').waitFor();
  await exact(page, 'Continuar').click();

  await app.close();
  const after = saved(dir);
  assert.equal(after.reviews, sql.lessons[0].exercises.length);
  assert.deepEqual([after.name, after.goal, after.lessons], ['Teste', 'ciencia', data.lessons], 'rever o tour não altera dados');
  assert.deepEqual(errors, []);
}

async function isolation() {
  const { app, page } = await open(mkdtempSync(join(tmpdir(), 'dada-e2e-')), []);
  await skipTour(page);
  assert.equal(await page.evaluate(() => typeof window.require + typeof window.process), 'undefinedundefined');
  await page.evaluate(() => { location.href = 'https://example.com/'; });
  await page.waitForTimeout(300);
  assert((await page.evaluate(() => location.protocol)) === 'file:', 'navegação externa bloqueada');
  assert.equal(await page.evaluate(() => fetch('https://example.com/').then(() => 'saiu', () => 'bloqueado')), 'bloqueado');

  await app.close();
}

async function tools() {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  const { app, page } = await open(dir, errors);
  const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png` });

  await skipTour(page);

  // Cartões
  await nav(page, 'Cartões');
  await page.getByRole('button', { name: 'Novo baralho' }).click();
  await page.getByLabel('Nome').fill('Meu baralho');
  await exact(page, 'Salvar baralho').click();
  await page.locator('.deck').filter({ hasText: 'Meu baralho' }).click();
  await page.getByRole('button', { name: 'Novo cartão' }).click();
  await page.getByLabel('Frente').fill('O que é grão?');
  await page.getByLabel('Verso').fill('O que uma linha da fato representa');
  await exact(page, 'Verde').click();
  await shot('08-cartao');
  await exact(page, 'Salvar cartão').click();
  await exact(page, 'Estudar 1').click();
  await page.keyboard.press('Space');
  await page.waitForTimeout(600);
  await shot('09-estudar');
  await page.keyboard.press('3');
  await page.getByText('Cartões em dia').waitFor();
  await exact(page, 'Continuar').click();

  // Mapa gerado, exclusão desfeita, cartão a partir da ideia
  await nav(page, 'Mapas');
  await page.getByRole('button', { name: 'Gerar de uma trilha' }).click();
  await page.locator('.choose').getByRole('button', { name: 'Machine learning' }).click();
  await page.waitForTimeout(700);
  await shot('10-mapa');
  const ideas = () => page.locator('.react-flow__node').count();
  const total = await ideas();
  await page.locator('.react-flow__node').filter({ hasText: 'Overfitting' }).click();
  await page.getByRole('button', { name: 'Ideia ligada' }).click();
  assert.equal(await ideas(), total + 1);
  await page.waitForTimeout(400);
  await page.locator('.map-side input').fill('Early stopping');
  await page.locator('.map-side textarea').fill('Parar quando a validação piora');
  await page.getByRole('button', { name: 'Criar cartão' }).click();
  await page.locator('.react-flow__node').filter({ hasText: 'Early stopping' }).click();
  await page.keyboard.press('Delete');
  await page.getByRole('button', { name: 'Desfazer' }).click();
  assert.equal(await ideas(), total + 1);
  await page.locator('.react-flow__node').filter({ hasText: 'Early stopping' }).waitFor();

  await nav(page, 'Buscar conceito');
  assert(await page.getByRole('searchbox').evaluate((e) => e === document.activeElement), 'busca pronta para digitar');
  await page.keyboard.type('idempotencia');
  await page.getByRole('heading', { name: 'Idempotência' }).waitFor();
  await shot('11-biblioteca');
  await nav(page, 'Perfil');
  await exact(page, 'Claro').click();
  await nav(page, 'Usar tema escuro');
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(24, 14, 44)');
  await exact(page, 'Escuro').and(page.locator('[aria-pressed=true]')).waitFor();
  await shot('12-perfil-escuro');
  await nav(page, 'Hoje');
  await shot('13-hoje-escuro');
  await app.close();
  const data = saved(dir);
  assert.equal(data.settings.theme, 'dark');
  assert(data.maps[0].ideas.some((i) => i.label === 'Early stopping' && i.note), 'ideia restaurada e salva');
  assert.equal(data.maps[0].links.length, data.maps[0].ideas.length - 1);
  assert(data.cards.some((c) => c.front === 'Early stopping'));
  assert.deepEqual(errors, []);
}

/** Abre as lições de um grupo de trilhas, passa por todos os passos e resolve todos os exercícios. */
async function sweep(part, theme) {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  writeFileSync(join(dir, 'dada.json'), JSON.stringify(seed(theme)));
  const { app, page } = await open(dir, errors);
  const types = new Set();
  let count = 0;
  for (const trail of part) {
    await nav(page, 'Minhas trilhas');
    await page.locator('.trail-card').filter({ has: page.getByText(trail.title, { exact: true }) }).click();
    for (const l of trail.lessons) {
      await page.locator('.pipeline').getByRole('button', { name: new RegExp(`^${l.title.replace(/[?.]/g, '\\$&')}`) }).click();
      for (const [i, s] of l.steps.entries()) {
        await page.getByRole('heading', { name: s.title, exact: true }).waitFor();
        await overflow(page, `${l.id} passo ${i + 1}`);
        if (s.widget && !['flow', 'compare'].includes(s.widget.kind)) {
          await page.waitForTimeout(300);
          await page.locator('.widget').screenshot({ path: `${SHOTS}/visual-${s.widget.kind}-${theme}.png` });
          for (const r of await page.locator('.widget input[type=range]').all()) { await r.focus(); await page.keyboard.press('End'); await page.keyboard.press('Home'); }
          await page.evaluate(async () => { for (const b of document.querySelectorAll('.widget button')) { b.click(); await new Promise((r) => setTimeout(r, 15)); } });
          await overflow(page, `${l.id} passo ${i + 1} depois de mexer`);
        }
        await exact(page, i === l.steps.length - 1 ? 'Ir para os exercícios' : 'Avançar').click();
      }
      for (let i = 0; i < l.exercises.length; i++) { types.add(await answer(page, true)); count++; await overflow(page, `${l.id} exercício`); await exact(page, 'Continuar').click(); }
      await page.getByText('Sem nenhum erro!').waitFor();
      await exact(page, 'Continuar').click();
    }
    assert(await exact(page, 'Desafio da trilha').isEnabled());
  }
  await app.close();
  assert.deepEqual(errors, []);
  return { count, types: [...types] };
}

/** Tempo de estudo, Evolução, filtros e favoritas, com histórico conhecido. */
async function evolution() {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  const [sql, bi, git] = ['sql', 'bi', 'github'].map((id) => trails.find((t) => t.id === id));
  const today = key(new Date());
  const learned = (l, ago) => [l.id, { times: 1, best: 1, at: daysAgo(ago).toISOString(), firstAt: daysAgo(ago).toISOString() }];
  const base = seed('light');
  const study = { [key(daysAgo(40))]: { sql: 1500 }, [today]: { bi: 1200, revisao: 300 } };
  for (let i = 1; i < 30; i++) study[key(daysAgo(i))] = { sql: (i * 700) % 4300 };
  const activity = Object.fromEntries([0, 1, 2, 4, 5, 9, 12, 40].map((n) => [key(daysAgo(n)), 20 + n]));
  writeFileSync(join(dir, 'dada.json'), JSON.stringify({ ...base, xp: 300, study, activity, studySince: key(daysAgo(60)), challenges: { sql: 0.9 }, lessons: Object.fromEntries([...sql.lessons.map((l) => learned(l, 40)), learned(bi.lessons[0], 0)]) }));
  let { app, page } = await open(dir, errors);
  const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png` });
  const stat = (name) => page.locator('.period-stats > div').filter({ hasText: name }).locator('dd').textContent();

  await nav(page, 'Evolução');
  await exact(page, 'Dia').click();
  assert.deepEqual([await stat('Tempo'), await stat('Dia ativo'), await stat('Lições')], ['25 min', 'Sim', '1']);
  assert(await exact(page, 'Próximo período').isDisabled());
  const term = bi.lessons[0].steps.find((s) => s.concept);
  await exact(page.locator('.learned'), term.concept.term).click();
  await page.getByRole('heading', { name: term.title, exact: true }).waitFor();
  await exact(page, 'Sair').click();
  assert.equal(await stat('Dia ativo'), 'Sim', 'volta ao mesmo período');
  // Calendário pelo teclado
  await exact(page, 'Mês').click();
  await page.waitForTimeout(100);
  await shot('19-evolucao-mes');
  const bars = await page.locator('.bars li').evaluateAll((l) => l.map((e) => e.getBoundingClientRect().width));
  assert(Math.max(...bars) - Math.min(...bars) < 1, `barras com larguras diferentes: ${bars}`);
  await exact(page, 'Período anterior').click();
  await page.locator('.cal-grid button[tabindex="0"]').focus();
  const before = await page.evaluate(() => Number(document.activeElement.textContent));
  await page.keyboard.press(before > 1 ? 'ArrowLeft' : 'ArrowRight');
  await page.keyboard.press('Enter');
  const picked = before > 1 ? before - 1 : before + 1;
  assert.match(await page.locator('.period').textContent(), new RegExp(`, ${picked} de `));
  await page.locator('.cal-grid button[aria-pressed=true]').waitFor();
  // Antes do registro: sem registro, e não zero
  await exact(page, 'Mês').click();
  for (let i = 0; i < 3; i++) await exact(page, 'Período anterior').click();
  assert.equal(await stat('Tempo'), 'sem registro');
  await page.getByText('Não há atividade neste período').waitFor();
  await nav(page, 'Hoje');
  await nav(page, 'Evolução');
  await exact(page, 'Semana').click();
  await shot('20-evolucao-semana');
  const row = page.locator('.progress li').filter({ hasText: 'SQL' });
  await row.getByText(`${sql.lessons.length} de ${sql.lessons.length}`, { exact: true }).waitFor();
  await row.getByText('90%').waitFor();
  await nav(page, 'Usar tema escuro');
  await page.evaluate(() => document.querySelector('.content').scrollTo(0, 500));
  await shot('21-evolucao-escuro');
  await page.evaluate(() => document.querySelector('.content').scrollTo(0, 9999));
  await shot('23-evolucao-trilhas');
  await row.click();
  await page.getByRole('heading', { name: 'SQL', exact: true }).waitFor();

  // Filtros e favoritas
  await nav(page, 'Minhas trilhas');
  const filter = (name) => page.getByRole('group', { name: 'Filtrar trilhas' }).getByRole('button', { name }).click();
  await filter('Favoritas (0)');
  await page.getByText('Use a estrela de uma trilha').waitFor();
  await filter('Todas');
  await exact(page, `Marcar ${git.title} como favorita`).click();
  await shot('22-trilhas-favorita');
  await filter('Em andamento (1)');
  assert.deepEqual(await page.locator('.trail-card b').allTextContents(), [bi.title]);
  await filter('Concluídas (1)');
  assert.deepEqual(await page.locator('.trail-card b').allTextContents(), [sql.title]);
  await page.waitForTimeout(500);
  for (const tab of ['Perfil', 'Cartões', 'Mapas', 'Biblioteca', 'Exercícios', 'Hoje', 'Evolução']) { await nav(page, tab); await page.waitForTimeout(250); }
  await page.waitForTimeout(400);
  // A explicação aberta acima durou menos de meio segundo e arredonda para zero.
  assert.deepEqual(saved(dir).study, study, 'telas que não são de estudo não somam tempo');
  await nav(page, 'Minhas trilhas');
  await filter('Concluídas (1)');

  // Sair no meio conta; fechar a janela durante a lição também; perder o foco pausa
  await page.locator('.trail-card').click();
  await exact(page, `${sql.lessons[0].title}, concluída`).click();
  await page.waitForTimeout(2200);
  await exact(page, 'Sair').click();
  await page.waitForTimeout(500);
  const first = saved(dir).study[today].sql;
  assert(first >= 2 && first <= 4, `sair no meio: ${first} s`);
  assert.equal(saved(dir).lessons[sql.lessons[0].id].times, 1);
  await exact(page, `${sql.lessons[0].title}, concluída`).click();
  await page.waitForTimeout(2200);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.waitForTimeout(4000);
  await app.close();
  const total = saved(dir).study[today].sql - first;
  assert(total >= 2 && total <= 4, `fechar a janela sem foco: ${total} s`);
  ({ app, page } = await open(dir, errors));
  await nav(page, 'Minhas trilhas');
  await page.getByRole('button', { name: 'Favoritas (1)' }).click();
  assert.deepEqual(await page.locator('.trail-card b').allTextContents(), [git.title]);
  await app.close();
  assert.deepEqual(errors, []);
}

// Partes independentes, em paralelo. `npm run test:e2e -- jornada` roda só uma, para investigar.
const parts = [[], [], []];
const size = (list) => list.flatMap((t) => t.lessons).reduce((n, l) => n + l.exercises.length + l.steps.length, 0);
for (const t of [...trails].sort((a, b) => size([b]) - size([a]))) parts.sort((a, b) => size(a) - size(b))[0].push(t);
const jobs = {
  jornada: journey, isolamento: isolation, 'janela mínima': narrow, ferramentas: tools, evolução: evolution,
  'varredura 1': () => sweep(parts[0], 'light'), 'varredura 2': () => sweep(parts[1], 'dark'), 'varredura 3': () => sweep(parts[2], 'light'),
};
const only = process.argv.slice(2);
const chosen = Object.entries(jobs).filter(([name]) => only.length === 0 || only.includes(name));
if (chosen.length === 0) throw new Error(`Partes disponíveis: ${Object.keys(jobs).join(', ')}`);
let failed = false;
await Promise.all(chosen.map(async ([name, job]) => {
  const start = Date.now();
  const took = () => `${((Date.now() - start) / 1000).toFixed(0)} s`;
  try {
    const r = await job();
    console.log(`ok      ${name} (${took()})${r ? `: ${r.count} exercícios, tipos ${r.types.join(', ')}` : ''}`);
  } catch (e) {
    failed = true;
    console.log(`FALHOU  ${name} (${took()})\n${e.stack}`);
  }
}));
process.exit(failed ? 1 : 0);
