// Teste de ponta a ponta no aplicativo real. Usa pasta de dados temporária.
// DADA_EXE=caminho.exe testa um executável empacotado em vez do código local.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { _electron } from 'playwright-core';
import { parse } from 'yaml';

const SHOTS = 'test-results';
mkdirSync(SHOTS, { recursive: true });
const trails = readdirSync('src/content/trilhas').map((f) => parse(readFileSync(`src/content/trilhas/${f}`, 'utf8')));
const bases = ['loja', 'streaming', 'hospital'].map((id) => parse(readFileSync(`src/content/bases/${id}.yaml`, 'utf8')));
const allLessons = trails.flatMap((t) => t.lessons.map((l) => ({ ...l, trail: t })));
const byQuestion = new Map(allLessons.flatMap((l) => l.exercises.map((e) => [e.q, e])));

async function open(dir, errors, at = (path) => path) {
  const exe = process.env.DADA_EXE && at(process.env.DADA_EXE);
  const app = await _electron.launch({ ...(exe ? { executablePath: exe } : { args: [at('.')] }), env: { ...process.env, DADA_DATA_DIR: dir } });
  const page = await app.firstWindow();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
  // Se a tela não aparecer, diz em que ponto a abertura parou.
  await page.waitForSelector('nav').catch(async (e) => {
    const stuck = new Promise((r) => setTimeout(r, 3000, 'a página não responde'));
    const state = await Promise.race([page.evaluate(() => `${document.readyState}, ${document.visibilityState}, ${performance.now().toFixed()} ms, #root: ${document.querySelector('#root')?.innerHTML.slice(0, 200)}`).catch(String), stuck]);
    throw new Error(`o app não abriu (${page.url()}; ${state}; ${errors.join(' | ') || 'sem erro na página'}). ${e.message}`);
  });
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
  assert.equal(data.version, 6);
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
  for (const s of sql.lessons[0].steps.slice(0, -1)) {
    await page.getByRole('heading', { name: s.title, exact: true }).waitFor();
    if (s.widget) await exact(page, s.widget.options[1].label).click();
    await exact(page, 'Avançar').click();
  }
  await page.getByRole('heading', { name: sql.lessons[0].steps.at(-1).title, exact: true }).waitFor();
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
  assert(data.lessons[sql.lessons[0].id].best < 1);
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

  await nav(page, 'Treinos');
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

  // A letra da unidade pode vir minúscula ou maiúscula, conforme quem abre
  for (const change of ['toLowerCase', 'toUpperCase']) {
    const again = await open(mkdtempSync(join(tmpdir(), 'dada-e2e-')), [], (path) => resolve(path).replace(/^[a-z]:/i, (d) => d[change]()));
    await again.app.close();
  }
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
  await page.getByText('Nova conquista!').waitFor({ state: 'detached' }); // o aviso cobriria parte do mapa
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
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(20, 20, 22)');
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

/** Responde a uma variação sem conhecê-la: erra se preciso, lê a resposta mostrada e acerta quando ela volta. */
async function answerVariation(page, known) {
  const box = page.locator('.exercise');
  const id = await box.evaluate((e) => [e.querySelector('h1').textContent, ...[...e.querySelectorAll('pre, .spot code')].map((x) => x.textContent), ...[...e.querySelectorAll('.bank .chip, .option span, .sort-row > span')].map((x) => x.textContent).sort()].join('|'));
  const right = known.get(id);
  const has = (q) => box.locator(q).count();
  const pickText = (scope, text) => scope.locator('.option').filter({ has: page.locator(`span:text-is(${JSON.stringify(text)})`) }).first().click();
  if (await has('.spot')) await box.locator('.spot button').nth(right ? Number(right.match(/^Linha (\d+)/)[1]) - 1 : 0).click();
  else if (await has('.match')) {
    const pairs = right?.split('; ').map((p) => p.split(' = '));
    const [l, r] = [box.locator('.match > div').first(), box.locator('.match > div').last()];
    for (let i = 0; i < await l.locator('.option').count(); i++) {
      if (pairs) { await pickText(l, pairs[i][0]); await pickText(r, pairs[i][1]); } else { await l.locator('.option').nth(i).click(); await r.locator('.option').nth(i).click(); }
    }
  } else if (await has('.sequence')) {
    const items = right?.split(' → ') ?? await box.locator('.bank .chip').allTextContents();
    for (const t of items) await exact(box.locator('.bank'), t).click();
  } else if (await has('.fill-text')) {
    const words = right?.split(', ') ?? (await box.locator('.bank .chip').allTextContents()).slice(0, await has('.slot'));
    for (const w of words) await exact(box.locator('.bank'), w).and(page.locator(':not(:disabled)')).first().click();
  } else if (await has('.sort')) {
    const groups = right?.split('; ').map((g) => [g.slice(0, g.indexOf(': ')), g.slice(g.indexOf(': ') + 2)]);
    for (const row of await box.locator('.sort-row').all()) {
      const item = await row.locator(':scope > span').textContent();
      const group = groups?.find(([, items]) => items.includes(item))[0];
      await (group ? exact(row, group) : row.locator('.chip').first()).click();
    }
  } else if (right && await has('[role=checkbox]')) {
    for (const t of right.split('; ')) await pickText(box, t);
  } else if (right) await pickText(box, right);
  else await box.locator('.option').first().click();
  await exact(page, 'Verificar').click();
  await page.locator('footer.ok, footer.bad').waitFor();
  const ok = await has('.right') > 0 && await page.locator('footer.ok').count() > 0;
  if (right) assert(ok, `a resposta mostrada deve ser aceita: ${id}`);
  if (!ok) known.set(id, (await page.locator('.feedback p').first().textContent()).replace(/^Resposta: /, ''));
  await overflow(page, 'variação');
  await exact(page, 'Continuar').click();
  return id;
}

/** Níveis, triagem e ponto de partida, inclusive para quem vem da 0.3. */
async function placement() {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  writeFileSync(join(dir, 'dada.json'), JSON.stringify({ ...seed('light'), settings: { ...seed('light').settings, unlockAll: false }, energy: { value: 0, updatedAt: Date.now() } }));
  let { app, page } = await open(dir, errors);
  const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png` });
  const base = trails.find((t) => t.id === 'fundamentos');
  const questions = parse(readFileSync('src/content/triagem/fundamentos.yaml', 'utf8'));
  const enter = async () => { await nav(page, 'Minhas trilhas'); await page.locator('.trail-card').filter({ hasText: base.title }).click(); };
  /** Responde só com o teclado até o resultado; `miss` diz o que não sabe. */
  const run = async (miss) => {
    let n = 0;
    for (;;) {
      await page.locator('.exercise h1, .placement-result h1').first().waitFor();
      if (await page.locator('.placement-result').count()) return n;
      const heading = await page.locator('.exercise h1').textContent();
      const q = questions.find((x) => x.q === heading);
      const text = miss.includes(q.id) ? 'Não sei' : q.correct;
      const options = await page.locator('.option span').allTextContents();
      assert.equal(options.at(-1), 'Não sei');
      await page.keyboard.press(String(options.indexOf(text) + 1));
      if (n === 0) { await page.waitForTimeout(350); await shot('61-triagem'); }
      assert.equal(await page.locator('.right, .wrong').count(), 0, 'sem certo ou errado durante a triagem');
      await overflow(page, q.id);
      await page.keyboard.press('Enter');
      await page.waitForFunction((h) => document.querySelector('.exercise h1')?.textContent !== h, heading);
      n++;
    }
  };
  // Trilha sem níveis não muda
  await nav(page, 'Minhas trilhas');
  await page.locator('.trail-card').filter({ hasText: 'Git e GitHub' }).click();
  assert.equal(await page.locator('.start-panel, .level').count(), 0);

  // Oferta, saída no meio e "Nunca vi isso"
  await enter();
  await page.waitForTimeout(300);
  await shot('60-niveis');
  assert.equal(await page.locator('.level').count(), 5);
  await exact(page, 'Descobrir meu nível').click();
  await page.keyboard.press('1');
  await page.keyboard.press('Enter');
  await page.getByText('Pergunta 2, de no máximo 12').waitFor();
  await exact(page, 'Sair').first().click();
  await page.locator('dialog').getByRole('button', { name: 'Sair' }).click();
  await exact(page, 'Nunca vi isso').click();
  await page.getByText('Seu ponto de partida').waitFor();
  assert(await exact(page, base.lessons[0].title).evaluate((e) => e === document.activeElement), 'foco no ponto de partida');
  assert.equal(await page.locator('.start-panel').count(), 0);

  // Sem energia, só pelo teclado: dúvida na segunda lição do Básico
  await exact(page, 'Mudar ponto de partida').click();
  await exact(page, 'Fazer a triagem').click();
  assert.equal(await run(['t8']), 8);
  await page.getByRole('heading', { name: `Sugestão: começar em "${base.lessons[3].title}"` }).waitFor();
  assert.deepEqual((await page.locator('.firm li').allTextContents()).map((t) => t.trim()), base.lessons.slice(0, 3).map((l) => l.title));
  await shot('62-triagem-resultado');
  await page.getByText('Ver as respostas').click();
  assert.equal(await page.locator('.answers > li').count(), 8);
  await overflow(page, 'respostas da triagem');
  await exact(page, 'Começar por aqui').click();
  await exact(page, `${base.lessons[0].title}, dispensada`).waitFor();
  assert(await exact(page, base.lessons[3].title).evaluate((e) => e === document.activeElement));
  assert(await exact(page, `${base.lessons[4].title}, bloqueada`).isDisabled());
  await page.waitForTimeout(300);
  await shot('63-dispensadas');
  await nav(page, 'Hoje');
  await exact(page, `Começar por ${base.title}`).waitFor();
  await page.waitForTimeout(600);
  const placed = saved(dir);
  assert.deepEqual([placed.xp, placed.energy.value, placed.activity, placed.memory, placed.lessons, placed.streak.count], [0, 0, {}, {}, {}, 0], 'triagem sem custo');
  assert.equal(placed.placements.fundamentos.from, 'triagem');

  // Tudo certo: último nível; a pessoa prefere outro
  await enter();
  await exact(page, 'Mudar ponto de partida').click();
  await exact(page, 'Fazer a triagem').click();
  assert.equal(await run([]), 12);
  await page.getByText('Você acertou tudo').waitFor();
  await page.locator('.levels').getByRole('button', { name: /^Intermediário/ }).click();
  await exact(page, `${base.lessons[3].title}, dispensada`).waitFor();
  await exact(page, 'Mudar ponto de partida').click();
  await exact(page, 'Voltar ao início').click();
  await page.waitForFunction(() => !document.body.innerText.includes('Dispensada.'));
  assert(await exact(page, base.lessons[4].title).isEnabled(), 'lição aberta não volta a fechar');

  // Desligar a energia, partir do último nível e concluir a trilha
  await nav(page, 'Perfil');
  await page.getByText(/^Energia/).first().click();
  await enter();
  await exact(page, 'Mudar ponto de partida').click();
  await exact(page, 'Escolher um nível').click();
  await shot('64-escolher-nivel');
  await page.locator('.levels').getByRole('button', { name: /^Avançado/ }).click();
  for (const l of base.lessons.slice(6)) {
    await exact(page, l.title).click();
    await exact(page, 'Ir para os exercícios').click();
    for (let i = 0; i < l.exercises.length; i++) { await answer(page, true); await exact(page, 'Continuar').click(); }
    await exact(page, 'Continuar').click();
  }
  await exact(page, 'Desafio da trilha').click();
  for (let i = 0; i < 16; i++) { await answer(page, true); await exact(page, 'Continuar').click(); }
  await page.getByText('Sem nenhum erro!').waitFor();
  await exact(page, 'Continuar').click();
  await nav(page, 'Minhas trilhas');
  await exact(page, 'Concluídas (1)').click();
  await page.getByText('6 dispensadas').waitFor();
  await nav(page, 'Evolução');
  await page.locator('.progress').getByText('2 de 2', { exact: true }).waitFor();
  assert.equal(await page.locator('.learned li').count(), base.lessons.slice(6).flatMap((l) => l.steps).filter((s) => s.concept).length, 'conceitos das dispensadas ficam de fora');
  await page.locator('.progress').scrollIntoViewIfNeeded();
  await shot('65-evolucao-dispensadas');
  await app.close();
  assert(saved(dir).study[key(new Date())].fundamentos > 0, 'tempo da triagem vai para a trilha');

  // Da 0.3: trilha concluída continua assim, com lições novas; em andamento não perde o que estava aberto
  const old = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  const V3 = ['fundamentos-formatos', 'fundamentos-oltp-olap', 'fundamentos-qualidade'];
  const learned = (list) => Object.fromEntries(list.map((id, i) => [id, { times: 1, best: 1, at: daysAgo(9 - i).toISOString(), firstAt: daysAgo(9 - i).toISOString() }]));
  const v3 = (list) => ({ ...seed('dark'), version: 3, settings: { ...seed('dark').settings, unlockAll: false }, practice: {}, practiceXp: { day: key(new Date()), xp: 0 }, solved: {}, queries: {}, boards: [], lessons: learned(list) });
  writeFileSync(join(old, 'dada.json'), JSON.stringify(v3(V3)));
  ({ app, page } = await open(old, errors));
  await nav(page, 'Minhas trilhas');
  await exact(page, 'Concluídas (1)').click();
  await page.getByText('5 lições novas').waitFor();
  await shot('66-licoes-novas');
  await page.locator('.trail-card').click();
  assert.equal(await page.locator('.node:disabled').count(), 0);
  await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; w.setSize(...w.getMinimumSize()); });
  await page.waitForTimeout(400);
  await overflow(page, 'níveis na janela mínima');
  await shot('67-niveis-escuro-minima');
  await exact(page, 'Gerar mapa mental do nível Básico').click();
  assert.equal(await page.getByLabel('Título do mapa').inputValue(), `Mapa: ${base.title}, Básico`);
  assert.equal(await page.locator('.react-flow__node').count(), 1 + 2 + base.lessons.slice(2, 4).flatMap((l) => l.steps).filter((s) => s.concept).length);
  await page.waitForTimeout(900);
  await shot('68-mapa-de-um-nivel');
  await app.close();
  assert.equal(JSON.parse(readFileSync(join(old, 'dada.v3.json'), 'utf8')).version, 3);
  writeFileSync(join(old, 'dada.json'), JSON.stringify(v3(V3.slice(0, 1))));
  ({ app, page } = await open(old, errors));
  await exact(page, `Continuar ${base.title}: ${base.lessons[3].title}`).click();
  assert(await exact(page, base.lessons[4].title).isEnabled(), 'lição aberta na 0.3 continua aberta');
  assert.equal(await page.locator('.start-panel').count(), 0, 'trilha iniciada não oferece a triagem');
  await app.close();
  assert.deepEqual(errors, []);
}

/** Continuar treinando: quando aparece, o que sorteia, e o que não altera. */
async function practice() {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  const [sql, git] = ['sql', 'github'].map((id) => trails.find((t) => t.id === id));
  const at = daysAgo(3).toISOString();
  const memory = { [`${sql.lessons[0].id}/e1`]: { stability: 9, dueAt: '2099-01-01T00:00:00.000Z' } };
  const lessons = Object.fromEntries(sql.lessons.slice(0, 2).map((l) => [l.id, { times: 1, best: 1, at, firstAt: at }]));
  writeFileSync(join(dir, 'dada.json'), JSON.stringify({ ...seed('light'), xp: 40, memory, lessons, energy: { value: 0, updatedAt: Date.now() } }));
  const { app, page } = await open(dir, errors);
  await nav(page, 'Treinos');
  await page.screenshot({ path: `${SHOTS}/24-treinos.png` });
  assert((await page.locator('main h2').first().textContent()).includes('Tudo em dia'), 'revisão no topo');
  await nav(page, 'Minhas trilhas');
  await page.locator('.trail-card').filter({ hasText: git.title }).click();
  assert.equal(await exact(page, 'Continuar treinando').count(), 0, 'sem lição concluída, sem treino');
  await nav(page, 'Treinos');
  await page.locator('.list-main').filter({ hasText: 'SQL' }).click();

  const known = new Map();
  const round = async () => {
    const seen = new Set();
    while (await page.locator('.exercise').count()) {
      const lesson = await page.locator('.exercise .eyebrow').textContent();
      assert(lesson !== sql.lessons[2].title, 'só lições concluídas');
      if (seen.size === 0) await page.screenshot({ path: `${SHOTS}/25-variacao-${known.size ? 2 : 1}.png` });
      seen.add(await answerVariation(page, known));
    }
    assert.equal(seen.size, 10);
    return seen;
  };
  const one = await round();
  await page.getByText('+10').waitFor();
  await page.screenshot({ path: `${SHOTS}/26-treino-fim.png` });
  await page.getByRole('button', { name: 'Treinar de novo' }).click();
  await page.locator('.exercise').waitFor();
  const two = await round();
  assert([...two].filter((x) => one.has(x)).length < 5, 'a segunda sessão muda');
  await exact(page, 'Continuar').click();
  await exact(page, 'Continuar treinando').waitFor();
  await page.screenshot({ path: `${SHOTS}/27-trilha-treino.png` });
  await page.waitForTimeout(500);
  await app.close();
  const data = saved(dir);
  assert.equal(data.xp, 60);
  assert.deepEqual([data.memory, data.lessons, data.energy.value], [memory, lessons, 0], 'agenda, lições e energia intactas');
  assert(data.study[key(new Date())].sql > 0, 'tempo vai para a trilha');
  assert.deepEqual(errors, []);
}

/** Visual de branches: passo a passo só pelo teclado, motivo do que não dá, e cenários. */
async function branchLesson() {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  writeFileSync(join(dir, 'dada.json'), JSON.stringify(seed('dark')));
  const { app, page } = await open(dir, errors);
  await nav(page, 'Minhas trilhas');
  await page.locator('.trail-card').filter({ has: page.getByText('Git e GitHub', { exact: true }) }).click();
  await page.locator('.pipeline').getByRole('button', { name: /^Trabalho em paralelo/ }).click();
  const w = page.locator('.widget');
  const shot = async (name) => { await page.mouse.move(0, 0); await page.waitForTimeout(250); await w.screenshot({ path: `${SHOTS}/${name}.png` }); };
  const balls = () => w.locator('circle.commit:not(.ghost)').count();
  const press = async (name) => { await exact(w, name).focus(); await page.keyboard.press('Enter'); };
  await w.getByText('Passo 1 de 4').waitFor();
  await press('Juntar a ideia na main');
  await w.getByText('Ainda não dá.').waitFor();
  await shot('70-branch-inicio');
  await press('Criar a branch ideia');
  assert.equal(await balls(), 1, 'criar branch não cria bolinha');
  await w.getByText('Não há bolinha nova').waitFor();
  assert.equal(await w.locator('rect.tag').count(), 2);
  await w.getByText('Passo 2 de 4').waitFor();
  await shot('71-branch-criada');
  await press('Fazer commit na ideia');
  await press('Ir para a main');
  await press('Fazer commit na main');
  await w.getByText('Passo 4 de 4').waitFor();
  await press('Juntar a ideia na main');
  await w.getByText('Ciclo completo!').waitFor();
  assert.equal(await balls(), 4);
  await shot('72-branch-merge');
  await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
  for (const [i, name] of ['Só a ideia andou', 'As duas andaram', 'Depois do merge'].entries()) {
    if (i === 0) await press('Cenários');
    await press(name);
    if (i < 2) await press('Juntar a ideia na main');
    await overflow(page, name);
    await shot(`73-branch-cenario-${i + 1}`);
  }
  await app.evaluate(({ BrowserWindow }) => { const x = BrowserWindow.getAllWindows()[0]; x.setSize(...x.getMinimumSize()); });
  await page.waitForTimeout(300);
  await overflow(page, 'branches na janela mínima');
  await app.close();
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
  // A explicação aberta acima é estudo e conta o que durou, conforme a carga da máquina. O resto não pode ter mudado.
  const settled = saved(dir).study;
  const extra = settled[today].bi - study[today].bi;
  assert(extra >= 0 && extra <= 5, `explicação: ${extra} s`);
  assert.deepEqual(settled, { ...study, [today]: { ...study[today], bi: study[today].bi + extra } });
  for (const tab of ['Perfil', 'Cartões', 'Mapas', 'Biblioteca', 'Treinos', 'Hoje', 'Evolução']) { await nav(page, tab); await page.waitForTimeout(250); }
  await page.waitForTimeout(400);
  assert.deepEqual(saved(dir).study, settled, 'telas que não são de estudo não somam tempo');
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
  assert.deepEqual([saved(dir).version, JSON.parse(readFileSync(join(dir, 'dada.v2.json'), 'utf8')).version], [6, 2], 'dados da 0.2 convertidos, com cópia');
  const total = saved(dir).study[today].sql - first;
  assert(total >= 2 && total <= 4, `fechar a janela sem foco: ${total} s`);
  ({ app, page } = await open(dir, errors));
  await nav(page, 'Minhas trilhas');
  await page.getByRole('button', { name: 'Favoritas (1)' }).click();
  assert.deepEqual(await page.locator('.trail-card b').allTextContents(), [git.title]);
  await app.close();
  assert.deepEqual(errors, []);
}

/** Com a trilha inteira concluída, o treino continua disponível, sorteia de todas as lições e aceita a resposta que mostra. */
async function finishedTrails(part, theme) {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  const at = daysAgo(3).toISOString();
  const lessons = Object.fromEntries(part.flatMap((t) => t.lessons).map((l) => [l.id, { times: 1, best: 1, at, firstAt: at }]));
  writeFileSync(join(dir, 'dada.json'), JSON.stringify({ ...seed(theme), lessons }));
  const { app, page } = await open(dir, errors);
  for (const trail of part) {
    await nav(page, 'Minhas trilhas');
    await page.locator('.trail-card').filter({ has: page.getByText(trail.title, { exact: true }) }).click();
    await exact(page, 'Continuar treinando').click();
    const [drawn, known] = [new Set(), new Map()];
    let answered = 0;
    while (await page.locator('.exercise').count()) {
      const label = await page.locator('.exercise .eyebrow').textContent();
      if (trail.lessons.some((l) => l.title === label)) drawn.add(label);
      assert(++answered <= 20, `${trail.id}: cada variação volta no máximo uma vez`);
      await answerVariation(page, known);
    }
    assert.equal(drawn.size, trail.lessons.length, `${trail.id}: todas as lições concluídas entram`);
    await exact(page, 'Continuar').click();
  }
  await app.close();
  assert.deepEqual(errors, []);
}

/** Bases de treino: dicionário, exemplos e lista de problemas só depois da confirmação. */
async function practiceBases() {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  writeFileSync(join(dir, 'dada.json'), JSON.stringify(seed('light')));
  const { app, page } = await open(dir, errors);
  await nav(page, 'Treinos');
  assert.equal(await page.locator('.bases:not(.lab-list) .list-main').count(), bases.length);
  await page.screenshot({ path: `${SHOTS}/28-treinos-bases.png`, fullPage: true });
  for (const [i, b] of bases.entries()) {
    if (i === 1) await nav(page, 'Usar tema escuro');
    if (i === 2) { await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; w.setSize(...w.getMinimumSize()); }); await page.waitForTimeout(300); }
    await nav(page, 'Treinos');
    await page.locator('.bases:not(.lab-list) .list-main').filter({ has: page.getByText(b.title, { exact: true }) }).click();
    await page.getByText('Dados fictícios.', { exact: false }).waitFor();
    for (const t of b.tables) {
      await exact(page.getByRole('group', { name: 'Tabela' }), t.name).click();
      const view = page.getByRole('region', { name: `Tabela ${t.name}` });
      await view.locator('.sample').waitFor();
      assert.deepEqual(await view.locator('table').first().locator('tbody th').allTextContents(), t.columns.map((c) => c.name));
      assert.equal(await view.locator('.sample tbody tr').count(), Math.min(6, readFileSync(new URL(`../src/content/bases/${b.id}/${t.name}.csv`, import.meta.url), 'utf8').trim().split('\n').length - 1));
      await overflow(page, `base ${b.id}, tabela ${t.name}`);
    }
    await page.screenshot({ path: `${SHOTS}/29-base-${b.id}.png` });
    assert.equal(await page.locator('.issues').count(), 0, 'problemas escondidos');
    await exact(page, 'Ver a lista de problemas').click();
    assert.equal(await page.locator('.issues').count(), 0, 'pede confirmação antes');
    await exact(page.getByRole('dialog'), 'Cancelar').click();
    assert.equal(await page.locator('.issues').count(), 0, 'cancelar não mostra');
    await exact(page, 'Ver a lista de problemas').click();
    await exact(page.getByRole('dialog'), 'Mostrar').click();
    assert.equal(await page.locator('.issues > li').count(), b.issues.length);
    await overflow(page, `problemas de ${b.id}`);
    await page.locator('.issues').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SHOTS}/30-problemas-${b.id}.png` });
    await page.getByRole('button', { name: 'Treinos', exact: true }).last().click();
  }
  await app.close();
  assert.deepEqual(errors, []);
}

/** Ambiente de SQL: consultas livres, interrupção, restauração, consultas guardadas e desafios. */
async function sqlLab() {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  writeFileSync(join(dir, 'dada.json'), JSON.stringify(seed('light')));
  let { app, page } = await open(dir, errors);
  const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png` });
  const editor = () => page.getByRole('textbox', { name: 'Consulta SQL' });
  const write = async (text) => { await editor().click(); await page.keyboard.press('Control+A'); await page.keyboard.insertText(text); await page.keyboard.press('Escape'); };
  const status = () => page.locator('.output [role=status]');
  const run = async (text, expected) => { await write(text); await page.keyboard.press('Control+Enter'); await status().getByText(expected).waitFor(); };
  const tab = (name) => exact(page.getByRole('group', { name: 'Apoio' }), name).click();
  const enter = async (base) => { await nav(page, 'Treinos'); await page.locator('.sql-list .list-main').filter({ has: page.getByText(base, { exact: true }) }).click(); };

  await enter('Loja');
  assert.equal(await page.locator('.list .list-main').count(), 10);
  await shot('31-sql-desafios');
  await exact(page, 'Consulta livre').click();
  // Teclado: digitação comum, sugestão, Ctrl+Enter e saída pelo Tab
  await editor().click();
  await page.keyboard.type('SELECT nome, canal FROM loj', { delay: 15 });
  await page.locator('.cm-tooltip-autocomplete').getByText('lojas').first().waitFor();
  await shot('32-sql-sugestao');
  await page.waitForTimeout(150);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Control+Enter');
  await status().getByText(/^8 linhas/).waitFor();
  assert.match(await editor().textContent(), /FROM lojas$/, 'a sugestão completa, e Ctrl+Enter não quebra linha');
  assert(await editor().evaluate((e) => e === document.activeElement), 'o foco continua no editor');
  await page.keyboard.press('Tab');
  assert(await exact(page, 'Executar').evaluate((e) => e === document.activeElement), 'Tab sai do editor');
  await run('SELECT * FROM itens', /^Primeiras 500 de 4\.964 linhas/);
  assert.equal(await page.locator('.result-table tbody tr').count(), 500);
  await overflow(page, 'resultado de SQL');
  await shot('33-sql-resultado');

  // Erros em português, com a mensagem original
  await run('SELECT nme FROM clientes', /Você quis dizer/);
  await page.getByText('no such column: nme').waitFor();
  await shot('34-sql-erro');
  await run("SELECT DATE_TRUNC('month', data) FROM pedidos", /strftime/);

  // Alterar, restaurar e interromper
  await run('UPDATE lojas SET uf = NULL; SELECT count(uf) AS n FROM lojas', /8 linhas alteradas na cópia de treino/);
  await run('DROP TABLE visitas', /Comando executado/);
  await run('SELECT count(*) FROM visitas', /Não há tabela/);
  await exact(page, 'Restaurar base').click();
  await page.getByText('Base restaurada.').waitFor();
  await run('SELECT count(*) AS n FROM visitas', /^1 linha/);
  const endless = 'WITH RECURSIVE n AS (SELECT 1 AS x UNION ALL SELECT x + 1 FROM n) SELECT count(*) FROM n';
  await run('DELETE FROM lojas', /8 linhas alteradas/);
  await write(endless);
  await page.keyboard.press('Control+Enter');
  await exact(page, 'Cancelar').waitFor();
  await page.waitForTimeout(500);
  await exact(page, 'Cancelar').click();
  await status().getByText(/Consulta cancelada.*voltou ao estado original/).waitFor();
  assert.equal(await editor().textContent(), endless, 'o texto continua no editor');
  await run('SELECT * FROM lojas', /^8 linhas/);
  await write(endless);
  const start = Date.now();
  await page.keyboard.press('Control+Enter');
  await exact(page, 'Cancelar').waitFor();
  await tab('Últimas');
  await page.locator('.queries li').first().waitFor();
  assert(Date.now() - start < 3000, 'o programa continua respondendo durante a consulta');
  await status().getByText(/passou de 10 segundos/).waitFor({ timeout: 15_000 });
  assert(Date.now() - start >= 9900);
  await run('SELECT * FROM lojas', /^8 linhas/);

  // Últimas e salvas; Ctrl+Z traz de volta o texto trocado
  await page.locator('.queries li').filter({ hasText: 'DROP TABLE visitas' }).getByRole('button').click();
  assert.equal(await editor().textContent(), 'DROP TABLE visitas');
  await page.keyboard.press('Control+Z');
  assert.equal(await editor().textContent(), 'SELECT * FROM lojas');
  await exact(page, 'Salvar consulta').click();
  await page.getByLabel('Nome').fill('Minhas lojas');
  await exact(page.getByRole('dialog'), 'Salvar').click();
  await page.locator('.queries').getByText('Minhas lojas').waitFor();
  await tab('Tabelas');
  await page.locator('.side-tables summary').first().click();
  await write('SELECT ');
  await exact(page, 'Escrever cidade').click();
  assert.equal(await editor().textContent(), 'SELECT cidade');
  await shot('35-sql-tabelas');
  await page.waitForTimeout(500);
  await app.close();
  let data = saved(dir);
  assert.deepEqual([data.xp, data.activity, data.streak.lastDay], [0, {}, null], 'consulta livre não dá XP nem dia ativo');
  assert(data.study[key(new Date())]['treino-sql'] >= 10, 'tempo separado da trilha');
  assert.equal(data.study[key(new Date())].sql, undefined);

  // Depois de reabrir, a consulta salva está na mesma base
  ({ app, page } = await open(dir, errors));
  await nav(page, 'Evolução');
  await page.locator('.sources').getByText('Treino de SQL').waitFor();
  await enter('Hospital');
  await exact(page, 'Consulta livre').click();
  await tab('Salvas');
  assert.equal(await page.locator('.queries').count(), 0, 'cada base tem as suas');
  await exact(page.getByRole('group', { name: 'Base' }), 'Loja').click();
  await tab('Salvas');
  await page.locator('.queries').getByText('Minhas lojas').click();
  await page.keyboard.press('Control+Enter');
  await status().getByText(/^8 linhas/).waitFor();

  // Desafio: diferença apontada, dica, outro caminho e repetição
  const challenge = async (title) => { await exact(page, 'Desafios').click(); await page.locator('.list-main').filter({ hasText: title }).click(); };
  const check = async (text) => { await write(text); await exact(page, 'Conferir').click(); await page.locator('.verdict').waitFor(); return page.locator('.verdict').textContent(); };
  await challenge('Cadastro sem compra');
  assert.match(await check('SELECT origem FROM clientes'), /1 coluna, e o pedido são 2/);
  assert.match(await check("SELECT origem, count(*) FROM clientes WHERE cadastro LIKE '2025%' GROUP BY 1"), /valores divergentes em/);
  assert.equal(await page.locator('.solution').count(), 0, 'a correção não mostra a solução');
  await page.getByRole('button', { name: 'Ver dica 1 de 2' }).click();
  await page.locator('.hints li').first().waitFor();
  await shot('36-sql-diferenca');
  assert.match(await check("SELECT origem, count(*) FROM clientes c WHERE cadastro LIKE '2025%' AND NOT EXISTS (SELECT 1 FROM pedidos WHERE cliente_id = c.id) GROUP BY 1 ORDER BY 2"), /Certo! \+15 XP/);
  await page.waitForTimeout(150);
  assert(await page.locator('.verdict').evaluate((e) => { const b = e.getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; }), 'a correção aparece sem rolar');
  await shot('37-sql-certo');
  await page.locator('.verdict').waitFor({ state: 'visible' });
  await exact(page, 'Conferir').click();
  await page.getByText('Você já tinha resolvido este desafio.').waitFor();
  // Solução vista antes: avisa, não dá XP e fica como praticado
  await page.getByRole('button', { name: 'Desafios de Loja' }).click();
  await page.locator('.list-main').filter({ hasText: 'O campeão de cada categoria' }).click();
  await exact(page, 'Ver solução').click();
  await exact(page.getByRole('dialog'), 'Cancelar').click();
  assert.equal(await page.locator('.solution').count(), 0);
  await exact(page, 'Ver solução').click();
  await exact(page.getByRole('dialog'), 'Mostrar').click();
  const solution = await page.locator('.solution pre').textContent();
  await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; w.setSize(...w.getMinimumSize()); });
  await nav(page, 'Usar tema escuro');
  assert.match(await check(solution), /não dá XP/);
  await page.waitForTimeout(300);
  await overflow(page, 'desafio na janela mínima');
  await shot('38-sql-solucao-escuro');
  await exact(page, 'Próximo desafio').click();
  await page.getByRole('heading', { name: 'Subiu ou caiu' }).waitFor();
  await page.getByRole('button', { name: 'Desafios de Loja' }).click();
  await page.locator('.list-main').filter({ hasText: 'O campeão de cada categoria' }).getByText('Praticado').waitFor();
  await page.locator('.list-main').filter({ hasText: 'Cadastro sem compra' }).getByText('Resolvido').waitFor();
  await overflow(page, 'lista de desafios na janela mínima');
  await exact(page, 'Consulta livre').click();
  await run('SELECT * FROM clientes', /^Primeiras 500/);
  await overflow(page, 'consulta livre na janela mínima');
  const tabs = await page.getByRole('group', { name: 'Apoio' }).getByRole('button').evaluateAll((l) => new Set(l.map((e) => e.getBoundingClientRect().top)).size);
  assert.equal(tabs, 1, 'abas de apoio em uma linha');
  await shot('39-sql-livre-minima');
  await nav(page, 'Treinos');
  await page.locator('.sql-list').getByText('2 de 10 desafios').waitFor();
  await page.screenshot({ path: `${SHOTS}/40-treinos-sql.png` });
  await page.waitForTimeout(500);
  await app.close();
  data = saved(dir);
  assert.equal(data.xp, 15);
  assert.equal(data.streak.count, 1);
  assert.deepEqual(errors, []);
}

/** Toda solução é aceita dentro do app, pela tela. */
async function sqlSolutions() {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  writeFileSync(join(dir, 'dada.json'), JSON.stringify(seed('dark')));
  const { app, page } = await open(dir, errors);
  let total = 0;
  for (const b of bases) {
    const list = parse(readFileSync(`src/content/desafios-sql/${b.id}.yaml`, 'utf8'));
    await nav(page, 'Treinos');
    await page.locator('.sql-list .list-main').filter({ has: page.getByText(b.title, { exact: true }) }).click();
    await page.locator('.list-main').first().click();
    for (const c of list) {
      await page.getByRole('heading', { name: c.title, exact: true }).waitFor();
      await page.getByRole('textbox', { name: 'Consulta SQL' }).click();
      await page.keyboard.insertText(c.solution);
      await exact(page, 'Conferir').click();
      await page.locator('.verdict.ok').waitFor();
      await overflow(page, c.id);
      total += [10, 15, 20][c.level - 1];
      await page.locator('.verdict .btn').click();
    }
  }
  await page.waitForTimeout(500);
  await app.close();
  const data = saved(dir);
  assert.equal(data.xp, total);
  assert.equal(Object.keys(data.solved).length, 30);
  assert.deepEqual(errors, []);
}

/** Ambiente de gráficos: tipos, teclado, orientação, painéis e um desafio. */
async function chartLab() {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  writeFileSync(join(dir, 'dada.json'), JSON.stringify(seed('light')));
  let { app, page } = await open(dir, errors);
  const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png` });
  const card = () => page.locator('.chart-card').first();
  const ready = async () => { await page.waitForTimeout(80); await page.waitForFunction(() => { const l = [...document.querySelectorAll('[data-ready]')]; return l.length > 0 && l.every((e) => e.dataset.ready === 'true'); }); };
  const pick = async (label, value) => { await page.getByLabel(label, { exact: true }).selectOption({ label: value }); };
  const enter = async (base) => { await nav(page, 'Treinos'); await page.locator('.chart-list .list-main').filter({ has: page.getByText(base, { exact: true }) }).click(); };
  const table = () => page.locator('.chart-card tbody tr').evaluateAll((l) => l.map((r) => [...r.children].map((c) => c.textContent)));
  const saveIn = async (board) => {
    await exact(page, 'Adicionar ao painel').click();
    if (board) await page.getByRole('dialog').getByLabel('Nome').fill(board);
    await exact(page.getByRole('dialog'), 'Adicionar').click();
    await page.getByRole('dialog').waitFor({ state: 'detached' });
  };

  await enter('Loja');
  assert.equal(await page.locator('.challenges .list-main').count(), 5);
  await exact(page, 'Explorar').click();
  await ready();
  assert(await page.locator('.hbars li').count() > 3, 'começa com um gráfico pronto');
  await shot('41-graficos-barras');

  // Só teclado: receita por mês em linha, com um valor de filtro
  const focused = () => page.evaluate(() => { const e = document.activeElement; return e.labels?.[0]?.textContent ?? e.getAttribute('aria-label') ?? e.textContent; });
  const tabTo = async (name) => { for (let i = 0; i < 40; i++) { if (await focused() === name) return; await page.keyboard.press('Tab'); } throw new Error(`o Tab não chega em ${name}`); };
  await exact(page, 'Explorar').focus();
  await tabTo('Tipo de gráfico');
  await page.keyboard.type('Linha');
  await tabTo('Dividir por');
  await page.keyboard.type('Data');
  await tabTo('Período');
  assert.equal(await page.getByLabel('Período', { exact: true }).inputValue(), 'month');
  await tabTo('Campo');
  await page.keyboard.type('Receita');
  await tabTo('Adicionar filtro');
  await page.keyboard.type('Status');
  const done = page.getByRole('checkbox', { name: 'concluído' });
  await done.waitFor();
  await done.evaluate((e) => { e.dataset.goal = 'sim'; });
  for (let i = 0; i < 60 && !(await page.evaluate(() => document.activeElement.dataset.goal)); i++) await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Space');
  await ready();
  assert(await done.isChecked());
  assert.equal(await card().getByRole('heading').first().textContent(), 'Receita, por mês');
  const plot = page.locator('.plot-box');
  for (let i = 0; i < 40 && !(await plot.evaluate((e) => e === document.activeElement)); i++) await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowRight');
  assert.match(await plot.locator('.sr').textContent(), /^jan\/24: R\$/);
  // Outra janela por cima: o foco sai da janela, e o mouse sai do gráfico
  for (const event of ['focusout', 'pointerout']) {
    await plot.locator(event === 'focusout' ? 'xpath=.' : '.plot').evaluate((e, type) => e.dispatchEvent(type === 'focusout' ? new FocusEvent(type, { bubbles: true }) : new PointerEvent(type, { bubbles: true, relatedTarget: document.body })), event);
    await page.waitForTimeout(50);
    assert.match(await plot.locator('.sr').textContent(), /^jan\/24: R\$/, `${event} não perde o ponto lido pelo teclado`);
  }
  await page.keyboard.press('ArrowLeft');
  await page.locator('.tooltip').waitFor();
  await shot('42-graficos-linha');
  await tabTo('Ver valores em tabela');
  await page.keyboard.press('Enter');
  const months = await table();
  assert.equal(months.length, 24);
  assert.deepEqual([months[0][0], months[11], months[23]], ['jan/24', ['dez/24', 'R$ 32.705'], ['dez/25', 'R$ 40.578']]);
  await exact(page, 'Ver gráfico').click();

  // Trocar o tipo mantém as escolhas
  await pick('Tipo de gráfico', 'Tabela');
  await ready();
  assert.deepEqual(await table(), months);
  assert(await done.isChecked());
  await pick('Tipo de gráfico', 'Barras');
  await ready();
  await page.locator('.plot .fill').nth(23).waitFor();
  assert.equal(await page.locator('.plot .fill').count(), 24);
  await page.locator('.plot').hover({ position: { x: 300, y: 150 } });
  await page.locator('.tooltip').waitFor();
  await shot('43-graficos-colunas');
  await saveIn('Resultado da rede');

  // Orientação, mais categorias do que cabem e razão
  await pick('Dividir por', 'Produto');
  await ready();
  assert.equal(await page.locator('.hbars li').count(), 13);
  await page.locator('.advice').getByText(/somadas em "Outros"/).waitFor();
  await exact(page, 'Ver valores em tabela').click();
  assert((await table()).length > 13, 'a tabela mostra todas');
  await pick('Tipo de gráfico', 'Linha');
  await page.locator('.advice').getByText(/Barras comparam melhor/).waitFor();
  await page.locator('.plot .line').waitFor(); // o gráfico escolhido continua
  await shot('44-graficos-orientacao');
  await exact(page, 'Visitas e compras').click();
  await pick('Tipo de gráfico', 'Barras');
  await pick('Cálculo', 'Razão entre somas');
  await page.getByText('Escolha por qual campo dividir da medida.').or(page.getByText('Escolha o campo da medida.')).waitFor();
  await pick('Soma de', 'Compras');
  await pick('Dividida pela soma de', 'Visitas');
  await ready();
  await page.getByText(/^Total geral: \d+,\d%$/).waitFor();
  await saveIn();
  await pick('Tipo de gráfico', 'Dispersão');
  await page.getByText('A dispersão compara duas medidas.').waitFor();
  assert.equal(await page.locator('.plot').count(), 0, 'sem gráfico vazio');
  assert(await exact(page, 'Adicionar ao painel').isDisabled());
  const vertical = page.getByRole('group', { name: 'Medida vertical' });
  await vertical.getByLabel('Cálculo').selectOption({ label: 'Soma' });
  await vertical.getByLabel('Campo').selectOption({ label: 'Visitas' });
  await ready();
  await page.locator('.plot circle').nth(4).waitFor();
  await shot('45-graficos-dispersao');
  await saveIn();
  await pick('Tipo de gráfico', 'Indicador');
  await ready();
  assert.match(await page.locator('.figure b').textContent(), /^\d+,\d%$/);
  await shot('46-graficos-indicador');

  // Filtro sem linhas
  await pick('Tipo de gráfico', 'Barras');
  await pick('Adicionar filtro', 'Mês');
  await page.getByLabel('De', { exact: true }).fill('2030-01-01');
  await page.getByText('Nenhuma linha atende aos filtros.').waitFor();
  await exact(page, 'Remover filtro Mês').click();
  await ready();

  // Painel: filtro comum, ordem, edição, limite e permanência
  await saveIn(); await saveIn(); await saveIn();
  assert.equal(saved(dir).boards?.length ?? 1, 1);
  await exact(page, 'Painéis').click();
  await page.locator('.list-main').filter({ hasText: 'Resultado da rede' }).click();
  await ready();
  assert.equal(await page.locator('.board > li').count(), 6);
  assert(await exact(page, 'Montar gráfico').isDisabled(), 'no máximo seis');
  await pick('Adicionar filtro', 'Região');
  const region = page.locator('.checks label').first();
  const name = (await region.textContent()).trim();
  const before = await page.locator('.chart-foot small').allTextContents();
  await region.click();
  await ready();
  const after = await page.locator('.chart-foot small').allTextContents();
  assert(before.length === after.length && before.every((t, i) => t !== after[i]), `todos os gráficos mudam com ${name}`);
  await overflow(page, 'painel');
  await shot('47-painel');
  await page.getByRole('button', { name: /^Editar / }).nth(1).click();
  await page.getByLabel('Título', { exact: true }).fill('Conversão por loja');
  await exact(page, 'Salvar no painel').click();
  await exact(page, 'Mover Conversão por loja para antes').click();
  assert.equal(await page.locator('.board h2').first().textContent(), 'Conversão por loja');
  await page.getByRole('button', { name: /^Remover / }).last().click();
  assert.equal(await page.locator('.board > li').count(), 5);
  await exact(page, 'Desfazer').click();
  assert.equal(await page.locator('.board > li').count(), 6);
  await page.getByLabel('Título do painel').fill('Rede em 2025');
  await page.waitForTimeout(500);
  await app.close();
  let data = saved(dir);
  assert.deepEqual([data.xp, data.activity, data.streak.lastDay], [0, {}, null], 'explorar não dá XP nem dia ativo');
  assert(data.study[key(new Date())]['treino-graficos'] >= 1);
  assert.equal(data.study[key(new Date())].bi, undefined);

  ({ app, page } = await open(dir, errors));
  await nav(page, 'Evolução');
  await page.locator('.sources').getByText('Treino de gráficos').waitFor();
  await enter('Loja');
  await exact(page, 'Painéis').click();
  await page.locator('.list-main').filter({ hasText: 'Rede em 2025' }).click();
  await ready();
  assert.equal(await page.locator('.board h2').first().textContent(), 'Conversão por loja');
  assert(await page.getByRole('checkbox', { name, exact: true }).isChecked(), 'o filtro continua');
  await page.locator('.board > li').nth(1).scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  await shot('52-painel-graficos');
  await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; w.setSize(...w.getMinimumSize()); });
  await nav(page, 'Usar tema escuro');
  await page.waitForTimeout(400);
  await ready();
  await overflow(page, 'painel na janela mínima');
  await shot('48-painel-escuro-minima');
  await exact(page, 'Excluir painel').click();
  await exact(page.getByRole('dialog'), 'Excluir').click();
  await exact(page, 'Novo painel').waitFor();
  assert.equal(await page.locator('.challenges li').count(), 0);

  // Desafio: erro explicado, nova tentativa e gráfico que sustenta a conclusão
  await exact(page, 'Desafios').click();
  const [, , c] = parse(readFileSync('src/content/desafios-graficos/loja.yaml', 'utf8'));
  await page.locator('.list-main').filter({ hasText: c.title }).click();
  await ready();
  await overflow(page, 'desafio de gráficos na janela mínima');
  await exact(page, 'Ver dica').click();
  await shot('49-desafio-grafico-escuro');
  const choose = async (o) => { await page.locator('.pick').filter({ hasText: o.text }).click(); await exact(page, 'Conferir').click(); };
  await choose(c.options.find((o) => !o.correct));
  await page.locator('.verdict.bad').waitFor();
  assert.equal(await page.locator('.evidence').count(), 0, 'o erro não entrega a resposta');
  await choose(c.options.find((o) => o.correct));
  await page.locator('.verdict.ok').getByText(`+${[10, 15, 20][c.level - 1]} XP`).waitFor();
  await ready();
  await overflow(page, 'conclusão na janela mínima');
  await page.locator('.verdict').scrollIntoViewIfNeeded();
  await shot('50-desafio-grafico-certo');
  await page.waitForTimeout(500);
  await app.close();
  data = saved(dir);
  assert.equal(data.xp, [10, 15, 20][c.level - 1]);
  assert.equal(data.streak.count, 1);
  assert.deepEqual(data.boards, []);
  assert.deepEqual(errors, []);
}

/** Todo desafio de análise se resolve pela tela e mostra o gráfico que o sustenta. */
async function chartSolutions() {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  writeFileSync(join(dir, 'dada.json'), JSON.stringify(seed('dark')));
  const { app, page } = await open(dir, errors);
  let total = 0;
  for (const b of bases) {
    const list = parse(readFileSync(`src/content/desafios-graficos/${b.id}.yaml`, 'utf8'));
    await nav(page, 'Treinos');
    await page.locator('.chart-list .list-main').filter({ has: page.getByText(b.title, { exact: true }) }).click();
    await page.locator('.list-main').first().click();
    for (const c of list) {
      await page.getByRole('heading', { name: c.title, exact: true }).waitFor();
      await page.locator('.pick').filter({ has: page.getByText(c.options.find((o) => o.correct).text, { exact: true }) }).or(page.locator('.pick').filter({ hasText: c.options.find((o) => o.correct).text })).first().click();
      await exact(page, 'Conferir').click();
      await page.locator('.verdict.ok').waitFor();
      await page.locator('.evidence').locator('.chart, .figure').waitFor();
      await overflow(page, c.id);
      await page.locator('.evidence').scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${SHOTS}/51-${c.id}.png` });
      total += [10, 15, 20][c.level - 1];
      await page.locator('.verdict .btn').click();
    }
  }
  await page.waitForTimeout(500);
  await app.close();
  const data = saved(dir);
  assert.equal(data.xp, total);
  assert.equal(Object.keys(data.solved).length, 15);
  assert.deepEqual(errors, []);
}

/** Treino livre de Git: teclado, botões, colega, conflito, pull request, reabertura e limite. */
async function gitLab() {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  writeFileSync(join(dir, 'dada.json'), JSON.stringify(seed('light')));
  let { app, page } = await open(dir, errors);
  const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png` });
  const enter = async () => { await nav(page, 'Treinos'); await page.locator('.git-list .list-main').click(); await exact(page, 'Treino livre').click(); await page.locator('.history li').first().waitFor(); };
  const last = () => page.locator('.terminal li').last();
  const git = async (line, text) => { await page.getByLabel('Comando', { exact: true }).fill(line); await page.keyboard.press('Enter'); await last().locator('.cmd').getByText(line).waitFor(); if (text) await last().getByText(text).first().waitFor(); };
  const file = (name) => page.locator('.file-list').getByRole('button', { name: new RegExp(`^${name}`) });
  const area = () => page.locator('.file-edit textarea');
  const swap = async (name, from, to) => { await file(name).click(); const old = await area().inputValue(); assert(old.includes(from), `${name} sem ${from}`); await area().fill(old.replace(from, to)); };
  const rows = () => page.locator('.history li b').allTextContents();
  /** Nenhuma etiqueta cortada, e cada ponto na altura do seu commit. */
  const whole = async (where) => assert.deepEqual(await page.evaluate(() => {
    const box = (e) => e.getBoundingClientRect();
    const items = [...document.querySelectorAll('.history li')], dots = [...document.querySelectorAll('.history circle')];
    return items.flatMap((li, i) => [
      ...[...li.children].filter((e) => e.scrollHeight > e.clientHeight + 1 && e.clientHeight || box(e).top < box(li).top - 1 || box(e).bottom > box(li).bottom + 1).map((e) => e.textContent),
      ...(Math.abs(box(dots[i]).top + box(dots[i]).height / 2 - box(li).top - box(li).height / 2) > 1 ? [`ponto ${i}`] : []),
    ]);
  }), [], `histórico inteiro: ${where}`);

  await enter();
  await overflow(page, 'treino de Git');
  assert.deepEqual(await rows(), ['Começa o projeto de vendas']);

  // Primeiro commit só com o teclado, por comando
  const focused = () => page.evaluate(() => { const e = document.activeElement; return e.getAttribute('aria-label') ?? e.textContent; });
  const tabTo = async (name) => { for (let i = 0; i < 40; i++) { if (await focused() === name) return; await page.keyboard.press('Tab'); } throw new Error(`o Tab não chega em ${name}`); };
  await exact(page, 'Treino livre').focus();
  await tabTo('Conteúdo de README.md');
  await page.keyboard.press('Control+End');
  await page.keyboard.type('\nFeito pela equipe de dados.');
  await tabTo('Comando');
  for (const line of ['git status', 'git add README.md', 'git commit -m "Assina o README"']) { await page.keyboard.type(line); await page.keyboard.press('Enter'); }
  await last().getByText(/histórico local/).waitFor();
  await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp');
  assert.equal(await page.getByLabel('Comando', { exact: true }).inputValue(), 'git add README.md');
  await page.keyboard.press('ArrowDown');
  assert.match(await page.getByLabel('Comando', { exact: true }).inputValue(), /^git commit/);
  assert.deepEqual(await rows(), ['Assina o README', 'Começa o projeto de vendas']);
  await page.getByText('com 1 commit para enviar').waitFor();

  // O mesmo por botão, com o comando à vista, também só com o teclado
  await git('git comit', 'Você quis dizer');
  await git('git rebase main', 'não neste treino');
  await exact(page, 'Nova branch').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.type('metas');
  await page.getByRole('dialog').getByText('git switch -c metas').waitFor();
  await page.keyboard.press('Enter');
  await last().getByText('git switch -c metas').waitFor();
  await swap('metas.csv', 'junho,150', 'junho,200');
  await exact(page, 'Preparar metas.csv').click();
  await exact(page, 'Tirar metas.csv do preparo').click();
  await exact(page, 'Preparar tudo').click();
  await exact(page, 'Commit').click();
  await page.keyboard.type('Sobe a meta "de junho"');
  await page.keyboard.press('Enter');
  await last().getByText(/histórico local/).waitFor();
  assert.equal((await rows())[0], 'Sobe a meta "de junho"');
  await exact(page, 'Enviar').click();
  await last().getByText('git push -u origin metas').waitFor();

  // Colega muda a mesma linha na main: busca não mexe nos arquivos, e o merge entra em conflito
  await page.getByRole('button', { name: 'GitHub simulado' }).click();
  await exact(page, 'Um colega envia uma mudança').click();
  await page.locator('.hub-branches').getByText('Aumenta a meta de junho, por Ana').waitFor();
  await exact(page, 'No seu computador').click();
  assert(!(await rows()).includes('Aumenta a meta de junho'), 'o desenho só mostra o que foi buscado');
  await git('git fetch', 'continuam iguais');
  assert((await rows()).includes('Aumenta a meta de junho'));
  assert.match(await area().inputValue(), /junho,200/);
  await git('git merge origin/main', 'mudaram o mesmo trecho');
  await file('metas.csv').getByText('em conflito').waitFor();
  await page.locator('.dispute').getByText('Em origin/main').waitFor();
  await page.locator('.toast').waitFor({ state: 'detached' });
  await page.evaluate(() => document.querySelector('.content').scrollTo(0, 0));
  await whole('conflito');
  await shot('50-git-conflito');
  await page.locator('.terminal').evaluate((e) => e.scrollIntoView({ block: 'end' }));
  await shot('50-git-terminal');
  // Marca esquecida: avisa a linha e só conclui se confirmar
  await git('git add .');
  await page.getByLabel('Comando', { exact: true }).fill('git commit -m "Junta"');
  await page.keyboard.press('Enter');
  await page.getByRole('dialog').getByText(/metas\.csv ainda tem marca de conflito na linha 7/).waitFor();
  await exact(page.getByRole('dialog'), 'Cancelar').click();
  await exact(page, 'Ficar com a primeira').click();
  await git('git add metas.csv');
  await exact(page, 'Concluir').click();
  await exact(page.getByRole('dialog'), 'Executar').click();
  await last().getByText(/dois pais/).waitFor();
  await exact(page, 'Enviar').click();

  // Pull request até a main local
  await page.getByRole('button', { name: 'GitHub simulado' }).click();
  await page.getByLabel('Título').fill('Sobe a meta de junho');
  await page.getByLabel('Motivo').fill('A campanha foi confirmada.');
  await exact(page, 'Abrir pull request').click();
  await page.locator('.patch .add').getByText('+junho,200').waitFor();
  await page.locator('.patch .del').getByText('-junho,165').waitFor();
  await shot('51-git-pull-request');
  await exact(page, 'Fazer o merge').click();
  await page.locator('.pull').getByText('Juntado').waitFor();
  await exact(page, 'No seu computador').click();
  await git('git switch main', 'agora são os da');
  await git('git push', 'commits que você ainda não tem');
  await git('git pull', 'ponteiro apenas avançou');
  await git('git push', 'já tem todos os commits');
  await file('metas.csv').click();
  assert.match(await area().inputValue(), /junho,200/);

  // Apagar com desfazer, arquivo novo e nome recusado
  await exact(page, 'Apagar metas.csv').click();
  await file('metas.csv').getByText('apagado').waitFor();
  await exact(page.locator('.toast'), 'Desfazer').click();
  await exact(page, 'Novo arquivo').click();
  await page.getByRole('dialog').getByLabel('Nome').fill('README.md');
  await page.getByRole('dialog').getByText('Já existe').waitFor();
  await page.getByRole('dialog').getByLabel('Nome').fill('dados/novo.csv');
  await exact(page.getByRole('dialog'), 'Criar').click();
  await area().fill('a,b');
  await file('dados/novo.csv').getByText('novo', { exact: true }).waitFor();
  await page.waitForTimeout(300);
  await shot('52-git-livre');
  await nav(page, 'Usar tema escuro');
  await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; w.setSize(...w.getMinimumSize()); });
  await page.waitForTimeout(400);
  await overflow(page, 'treino de Git na janela mínima');
  await whole('janela mínima');
  await shot('53-git-escuro-minima');
  const history = page.locator('.git-side .panel').first();
  await history.evaluate((e) => e.scrollIntoView({ block: 'start' }));
  await shot('53-git-historico-escuro');
  await nav(page, 'Usar tema claro');
  await page.waitForTimeout(300);
  await history.evaluate((e) => e.scrollIntoView({ block: 'start' }));
  await shot('53-git-historico-claro');
  await page.waitForTimeout(5200);
  const before = await rows();
  await page.waitForTimeout(500);
  await app.close();
  let data = saved(dir);
  assert.deepEqual([data.xp, data.activity, data.streak.lastDay], [0, {}, null], 'treino livre não dá XP nem dia ativo');
  assert(data.study[key(new Date())]['treino-git'] >= 5, 'tempo separado da trilha');
  assert.equal(data.study[key(new Date())].github, undefined);

  // Reabrir: tudo no lugar. Depois, o limite de commits, e o recomeço com confirmação
  const fill = data.repo.commits[0];
  while (data.repo.commits.length < 200) data.repo.commits.push({ ...fill, id: `x${data.repo.commits.length}`, parents: [] });
  writeFileSync(join(dir, 'dada.json'), JSON.stringify(data));
  ({ app, page } = await open(dir, errors));
  await nav(page, 'Evolução');
  await page.locator('.sources').getByText('Treino de Git').waitFor();
  await enter();
  assert.deepEqual(await rows(), before);
  await file('dados/novo.csv').click();
  assert.equal(await area().inputValue(), 'a,b');
  await git('git add .');
  await git('git commit -m "a mais"', 'limite de 200 commits');
  assert.deepEqual(await rows(), before);
  await exact(page, 'Recomeçar').click();
  await exact(page.getByRole('dialog'), 'Cancelar').click();
  assert.deepEqual(await rows(), before);
  await exact(page, 'Recomeçar').click();
  await exact(page.getByRole('dialog'), 'Recomeçar').click();
  await page.waitForFunction(() => document.querySelectorAll('.history li').length === 1);
  await app.close();
  assert.deepEqual(errors, []);
}

/** Todo texto das células tem contraste com o que está atrás dele, cabe na célula, e a página tem uma só rolagem. */
const readable = async (page, where) => assert.deepEqual(await page.evaluate(() => {
  const rgb = (c) => { const x = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data]; };
  const light = ([r, g, b]) => { const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const behind = (e) => { for (let x = e; x; x = x.parentElement) { const c = rgb(getComputedStyle(x).backgroundColor); if (c[3] > 250) return c; } return [255, 255, 255, 255]; };
  const bad = [];
  for (const e of document.querySelectorAll('.cell-out *, .note *, .cell-bar *')) {
    if (![...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) || e.closest('.sr, :disabled')) continue;
    const [a, b] = [light(rgb(getComputedStyle(e).color)), light(behind(e))].sort((p, q) => q - p);
    if ((a + 0.05) / (b + 0.05) < 4.5) bad.push(`pouco contraste: ${e.textContent.slice(0, 30)}`);
  }
  for (const e of document.querySelectorAll('.cell')) if (e.scrollWidth > e.clientWidth + 1) bad.push(`${e.getAttribute('aria-label')} mais larga que a tela`);
  const d = document.scrollingElement;
  if (d.scrollHeight > d.clientHeight + 1) bad.push('segunda barra de rolagem');
  return bad;
}), [], `legível: ${where}`);

/** Abre um notebook novo da Loja e devolve os atalhos para usá-lo. */
async function openNotebook(dir, errors, name) {
  const { app, page } = await open(dir, errors);
  await nav(page, 'Treinos');
  await page.locator('.py-list').getByText('Loja', { exact: true }).click();
  await exact(page, 'Notebooks').click();
  if (name) await page.locator('.notebooks').getByText(name).click(); else await exact(page, 'Novo notebook').click();
  const cell = (n) => page.locator('.cell').nth(n - 1);
  const editor = (n) => page.getByLabel(`Código da célula ${n}`, { exact: true });
  const ready = () => page.getByText('Python pronto').waitFor({ timeout: 30_000 });
  /** Escreve na célula, executa e espera terminar. Devolve o que ela mostra. */
  const run = async (n, code) => {
    if (code !== undefined) await editor(n).fill(code);
    await exact(page, `Executar célula ${n}`).click();
    await page.waitForFunction((k) => ['done', 'stopped'].includes(document.querySelectorAll('.cell')[k - 1].dataset.state), n, { timeout: 30_000 });
    return cell(n).locator('.cell-out').innerText();
  };
  const order = (n) => cell(n).locator('.order').innerText();
  return { app, page, cell, editor, ready, run, order };
}

/** Notebook: teclado, ordem, mover, remover e desfazer, textos, tabelas, gráficos e erros. */
async function notebook() {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  writeFileSync(join(dir, 'dada.json'), JSON.stringify(seed('light')));
  const { app, page, cell, editor, run, order } = await openNotebook(dir, errors);
  const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png` });
  const focused = () => page.evaluate(() => document.activeElement.getAttribute('aria-label') ?? document.activeElement.textContent.trim());

  // Antes de estar pronto: dá para escrever, e a célula roda sozinha depois
  await page.getByText('Preparando o Python').waitFor();
  await page.getByText('Os resultados não ficam guardados').waitFor();
  await editor(1).focus();
  await page.keyboard.press('Control+Enter');
  await cell(1).getByText('assim que o Python estiver pronto').waitFor();
  await cell(1).getByText(/^Primeiras|^5 linhas e/).waitFor({ timeout: 30_000 });
  assert.match(await order(1), /1/);
  // Shift+Enter cria a próxima e leva o foco. Só com o teclado, inclusive o recuo
  await editor(1).focus();
  await page.keyboard.press('Shift+Enter');
  assert.equal(await focused(), 'Código da célula 2');
  await page.keyboard.type('for i in range(2):\nprint("volta", i)');
  await page.keyboard.press('Control+Enter');
  await cell(2).getByText(/volta 0\s+volta 1/).waitFor().catch(async (e) => { throw new Error(`${await cell(2).innerText()}\n${e.message}`); });
  await page.keyboard.press('Escape');
  await page.keyboard.press('Tab');
  assert.notEqual(await focused(), 'Código da célula 2', 'Esc e Tab saem do editor');

  // Uma célula usa a variável da outra, com o número da execução
  await exact(page, 'Nova célula de código').click();
  assert.equal(await focused(), 'Código da célula 3');
  assert.match(await run(3, 'clientes = pd.read_csv("clientes.csv")\nlen(clientes) > 100'), /True/);
  const third = await order(3);
  await run(1);
  assert(Number((await order(1)).match(/\d+/)[0]) > Number(third.match(/\d+/)[0]), 'a ordem mostra a execução mais recente');

  // Tabela grande, texto longo e gráfico
  assert.match(await run(3, 'import numpy as np\npd.DataFrame(np.arange(20_000).reshape(10_000, 2), columns=["a", "b"])'), /Primeiras 50 de 10\.000 linhas e 2 colunas/);
  assert.match(await run(3, 'for i in range(5000): print("linha", i)'), /foram cortados/);
  await overflow(page, 'notebook com texto longo');
  await run(3, 'import matplotlib.pyplot as plt\npedidos = pd.read_csv("pedidos.csv")\npedidos.groupby("status").size().plot.barh(title="Pedidos por situação")\nplt.xlabel("Pedidos")\nplt.show()');
  const chart = page.getByRole('img', { name: 'Gráfico. Pedidos por situação, eixo horizontal: Pedidos' });
  await chart.waitFor();
  assert(await chart.evaluate((e) => e.naturalWidth) > 200, 'gráfico desenhado');
  assert(!(await cell(3).innerText()).includes('Warning'), 'plt.show() sem aviso');

  // Texto
  await exact(page, 'Nova célula de texto').click();
  assert.equal(await focused(), 'Texto da célula 4');
  await page.keyboard.type('# O que vi\nQuase tudo foi **concluído**.');
  await page.keyboard.press('Control+Enter');
  await cell(4).getByRole('heading', { name: 'O que vi' }).waitFor();
  // Mover pelo teclado mantém o foco; remover pode ser desfeito
  await exact(page, 'Subir célula 4').focus();
  await page.keyboard.press('Enter');
  await cell(3).getByRole('heading', { name: 'O que vi' }).waitFor();
  assert.equal(await focused(), 'Subir célula 3');
  await exact(page, 'Remover célula 2').focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('.cell').count(), 3);
  await page.waitForTimeout(9500);
  assert.equal(await page.locator('.toast').count(), 0);
  assert.equal(await focused(), 'Desfazer remoção', 'continua à mão depois que o aviso some');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('.cell').count(), 4);
  assert.match(await editor(2).innerText(), /volta/);
  await page.evaluate(() => document.querySelector('.content').scrollTo(0, 330));
  await readable(page, 'resultados');
  await shot('60-notebook');

  // Erros: linha, explicação e mensagem original
  assert.match(await run(2, 'x = 1\npedidos["statu"]'), /linha 2[\s\S]*quis dizer status[\s\S]*Mensagem original: KeyError/);
  assert.match(await run(2, 'import sklearn'), /não acompanha o Dada[\s\S]*pandas, numpy e matplotlib/);
  await readable(page, 'erro');
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.cm-tooltip-autocomplete').count(), 0, 'sugestões por cima do resultado');
  await shot('61-notebook-erro');
  // Executar tudo para na primeira que falha e respeita a ordem da página
  await exact(page, 'Executar tudo').click();
  await cell(2).getByText('Mensagem original').waitFor({ timeout: 30_000 });
  await page.getByText('Python pronto').waitFor();
  assert.deepEqual([await order(1), await order(2)].map((t) => t.match(/\d+/)[0]), ['1', '2']);
  assert.match(await order(4), /\[ \]/);

  await app.close();
  assert.deepEqual(errors, []);
}

/** Escreve em uma célula de um desafio e confere. */
const respond = async (page, code, n = 2) => {
  await page.getByLabel(`Código da célula ${n}`, { exact: true }).fill(code);
  await exact(page, 'Conferir').click();
};

/** As cinco soluções de Python de cada base, pela tela. */
const pythonSolutions = (b) => async () => {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  writeFileSync(join(dir, 'dada.json'), JSON.stringify(seed('dark')));
  const { app, page } = await open(dir, errors);
  const list = parse(readFileSync(`src/content/desafios-python/${b.id}.yaml`, 'utf8'));
  await nav(page, 'Treinos');
  await page.locator('.py-list .list-main').filter({ has: page.getByText(b.title, { exact: true }) }).click();
  await page.locator('.list-main').first().click();
  for (const c of list) {
    await page.getByRole('heading', { name: c.title, exact: true }).waitFor();
    await respond(page, c.solution);
    await page.locator('.verdict.ok').waitFor({ timeout: 40_000 });
    await overflow(page, c.id);
    await page.locator('.verdict .btn').click();
  }
  await page.waitForTimeout(500);
  await app.close();
  const data = saved(dir);
  assert.equal(data.xp, 10 + 10 + 15 + 15 + 20);
  assert.equal(Object.keys(data.solved).length, 5);
  assert.deepEqual(errors, []);
};

/** Desafio de Python: diferença, erro, variável perdida, outro caminho, parada, dicas e solução vista. */
async function pythonChallenge() {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  writeFileSync(join(dir, 'dada.json'), JSON.stringify(seed('light')));
  const { app, page } = await open(dir, errors);
  const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png` });
  /** O começo do resultado fica à vista, sem a barra fixa por cima. */
  const clear = async () => assert(await page.evaluate(() => document.querySelector('.verdict').getBoundingClientRect().top >= document.querySelector('.nb-bar').getBoundingClientRect().bottom), 'resultado coberto pela barra');
  const says = async (text) => { await page.locator('.verdict').getByText(text).first().waitFor({ timeout: 40_000 }); await readable(page, String(text)); await clear(); };
  const enter = async (title) => {
    await nav(page, 'Treinos');
    await page.locator('.py-list').getByText('Loja', { exact: true }).click();
    await page.locator('.list-main').getByText(title, { exact: true }).click();
    await page.getByRole('heading', { name: title, exact: true }).waitFor();
  };
  await enter('Um estado, uma sigla');
  // Conferir antes de o Python estar pronto: espera e corrige sem novo clique
  await exact(page, 'Conferir').click();
  await page.getByText('A correção começa assim que').waitFor();
  await says('Falta guardar uma tabela');
  await respond(page, 'resposta = clientes["uf"].value_counts()');
  await says(/linhas, e o esperado são/);
  assert(!(await page.locator('.verdict').innerText()).includes('SÃO PAULO'), 'não mostra a solução');
  await shot('64-python-desafio-diferenca');
  await respond(page, 'resposta = len(clientes)');
  await says(/guarda um número, e o pedido é uma tabela/);
  await respond(page, 'resposta = clientes["estado"]');
  await says(/Mensagem original/);

  // Variável que só existe na memória do notebook
  await page.getByLabel('Código da célula 2', { exact: true }).fill('siglas = clientes["uf"].str.upper()\nsiglas.head()');
  await exact(page, 'Executar célula 1').click();
  await exact(page, 'Executar célula 2').click();
  await page.locator('.cell').nth(1).getByText('5 linhas e 1 coluna').waitFor({ timeout: 30_000 });
  await respond(page, 'resposta = siglas.replace({"SÃO PAULO": "SP"}).value_counts()');
  await says(/ainda está na memória do notebook/);
  await shot('65-python-desafio-variavel');
  // Conferir não apaga o que está no notebook
  await page.getByLabel('Código da célula 2', { exact: true }).fill('len(siglas) > 100');
  await exact(page, 'Executar célula 2').click();
  await page.locator('.cell').nth(1).getByText('True').waitFor({ timeout: 10_000 });
  assert.equal(await page.locator('.verdict').count(), 0, 'executar tira o resultado antigo');

  // Parar a correção
  await respond(page, 'while True:\n    pass');
  await page.getByText('Conferindo…').waitFor();
  await page.waitForTimeout(300);
  await exact(page, 'Parar').click();
  await says('Você interrompeu a execução');

  // Outro caminho, com laço, devolvendo um dicionário
  await respond(page, 'resposta = {}\nfor uf in clientes["uf"]:\n    uf = uf.upper().replace("SÃO PAULO", "SP")\n    resposta[uf] = resposta.get(uf, 0) + 1');
  await page.locator('.verdict.ok').getByText('Certo! +15 XP').waitFor({ timeout: 40_000 });
  await readable(page, 'certo');
  await clear();
  await shot('66-python-desafio-certo');
  await exact(page, 'Conferir').click();
  await says('Você já tinha resolvido');

  // Solução vista antes: sem XP. As células continuam lá ao voltar
  await page.locator('.verdict .btn').click();
  await page.getByRole('heading', { name: 'Vendas sem cadastro', exact: true }).waitFor();
  assert.equal(await page.locator('.hints').count(), 0);
  await exact(page, 'Ver dica 1 de 2').click();
  assert.equal(await page.locator('.hints li').count(), 1);
  await exact(page, 'Ver solução').click();
  await exact(page.getByRole('dialog'), 'Mostrar').click();
  await page.locator('.solution pre').waitFor();
  await nav(page, 'Usar tema escuro');
  await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; w.setSize(...w.getMinimumSize()); });
  await page.waitForTimeout(400);
  await respond(page, 'resposta = set(itens["produto_id"]) - set(produtos["id"])');
  await says('este desafio não dá XP');
  await overflow(page, 'desafio de Python na janela mínima');
  await shot('67-python-desafio-escuro');
  await enter('Vendas sem cadastro');
  assert.match(await page.getByLabel('Código da célula 2', { exact: true }).innerText(), /set\(itens/);
  await page.locator('.back').click();
  assert.equal(await page.locator('.state').filter({ hasText: 'Resolvido' }).count(), 1);
  assert.equal(await page.locator('.state').filter({ hasText: 'Praticado' }).count(), 1);
  await shot('68-python-desafios');
  await page.waitForTimeout(500);
  await app.close();
  const data = saved(dir);
  assert.equal(data.xp, 15);
  assert.equal(data.solved['loja-python-clientes-por-estado'].seen, false);
  assert.equal(data.solved['loja-python-produtos-fantasmas'].seen, true);
  assert.equal(data.notebooks.length, 0, 'o desafio não cria notebook');
  assert.deepEqual(errors, []);
}

/** Notebook guardado: parada, reinício, tema escuro, reabertura, tempo e exclusão. */
async function notebookSaved() {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  const now = new Date().toISOString();
  const cells = [['code', 'import pandas as pd\npedidos = pd.read_csv("pedidos.csv")\nlen(pedidos)'], ['code', '1 + 1'], ['text', '# O que vi\nQuase tudo foi **concluído**.'], ['code', '']].map(([kind, text], i) => ({ id: `c${i}`, kind, text }));
  writeFileSync(join(dir, 'dada.json'), JSON.stringify({ ...seed('light'), version: 5, practice: {}, practiceXp: { day: key(new Date()), xp: 0 }, solved: {}, queries: {}, boards: [], placements: {}, opened: [], completed: {}, repo: null, notebooks: [{ id: 'n1', name: 'Pedidos', base: 'loja', cells, updatedAt: now }] }));
  let { app, page, cell, editor, ready, run } = await openNotebook(dir, errors, 'Pedidos');
  const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png` });
  await ready();
  await run(1);

  // Parar: avisa da perda e refaz as anteriores. O CSV alterado volta ao original
  await run(2, 'open("pedidos.csv", "w").write("a\\n1")\nlen(pd.read_csv("pedidos.csv"))');
  await editor(4).fill('while True:\n    pass');
  await exact(page, 'Executar célula 4').click();
  await cell(4).getByText('Executando…').waitFor();
  await page.waitForTimeout(300);
  await exact(page, 'Parar célula 4').click();
  await cell(4).getByText('as variáveis se perderam').waitFor();
  await cell(1).getByText('antes do reinício').waitFor();
  assert.match(await editor(4).innerText(), /while True/);
  await editor(2).fill('len(pd.read_csv("pedidos.csv")) > 1000');
  await exact(cell(4), 'Executar as células anteriores').click();
  await cell(2).getByText('True').waitFor({ timeout: 30_000 });
  // Desistir durante o preparo só esvazia a fila
  await exact(page, 'Reiniciar').click();
  await exact(page, 'Executar célula 1').click();
  await exact(page, 'Parar célula 1').click();
  await ready();
  assert.equal(await cell(1).getByText('assim que o Python').count(), 0);

  // Dicionário escreve na célula em uso, e as versões aparecem
  await exact(page, 'Nova célula de código').click();
  await page.locator('.side-tables summary').filter({ hasText: 'produtos' }).click();
  await page.getByRole('button', { name: 'Escrever pd.read_csv("produtos.csv")' }).click();
  assert.match(await editor(5).innerText(), /pd\.read_csv\("produtos\.csv"\)/);
  await page.locator('summary').filter({ hasText: 'Sobre este Python' }).click();
  await page.getByText(/Python 3\.14\.\d+, com pandas 3\.\d/).waitFor();
  await page.getByLabel('Nome do notebook').fill('Situação dos pedidos');

  // Tema escuro e janela mínima
  await run(4, 'import pandas as pd\npedidos = pd.read_csv("pedidos.csv")\ndisplay(pedidos.head(2))\nsituacao = pedidos.groupby("status").size()\nsituacao.plot.barh(title="Pedidos por situação", figsize=(6, 2.3))');
  await cell(4).getByRole('img').waitFor();
  await cell(4).evaluate((e) => e.scrollIntoView({ block: 'start' }));
  await page.evaluate(() => document.querySelector('.content').scrollBy(0, -70));
  await page.waitForTimeout(500);
  await shot('63-notebook-grafico');
  await nav(page, 'Usar tema escuro');
  await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; w.setSize(...w.getMinimumSize()); });
  await page.waitForTimeout(400);
  await overflow(page, 'notebook na janela mínima');
  await cell(4).evaluate((e) => e.scrollIntoView({ block: 'start' }));
  await page.evaluate(() => document.querySelector('.content').scrollBy(0, -70));
  await readable(page, 'tema escuro');
  await cell(4).getByRole('img').waitFor();
  await shot('62-notebook-escuro');
  await page.waitForTimeout(500);
  await app.close();

  // Reabrir: mesma ordem, sem resultados, com o tempo separado e sem dia ativo
  let data = saved(dir);
  assert.deepEqual([data.xp, data.activity, data.streak.lastDay], [0, {}, null], 'notebook não dá XP nem dia ativo');
  assert(data.study[key(new Date())]['treino-python'] >= 5, 'tempo separado da trilha');
  assert.equal(data.study[key(new Date())].python, undefined);
  assert.deepEqual(data.notebooks[0].cells.map((c) => c.kind), ['code', 'code', 'text', 'code', 'code']);
  assert(!JSON.stringify(data.notebooks).includes('<svg'), 'resultados não são guardados');
  ({ app, page } = await open(dir, errors));
  await nav(page, 'Evolução');
  await page.locator('.sources').getByText('Treino de Python').waitFor();
  await nav(page, 'Treinos');
  await page.locator('.py-list').getByText('Loja', { exact: true }).click();
  await exact(page, 'Notebooks').click();
  await page.locator('.notebooks').getByText('Situação dos pedidos').click();
  await page.getByText('Os resultados não ficam guardados').waitFor();
  assert.equal(await page.locator('.cell').count(), 5);
  await page.locator('.cell').nth(2).getByRole('heading', { name: 'O que vi' }).waitFor();
  assert.match(await page.getByLabel('Código da célula 1', { exact: true }).innerText(), /read_csv/);
  // Excluir pede confirmação
  await exact(page, 'Excluir').click();
  await exact(page.getByRole('dialog'), 'Cancelar').click();
  assert.equal(await page.locator('.cell').count(), 5);
  await exact(page, 'Excluir').click();
  await exact(page.getByRole('dialog'), 'Excluir').click();
  await exact(page, 'Novo notebook').waitFor();
  assert.equal(await page.locator('.notebooks li').count(), 0);
  await page.waitForTimeout(500);
  await app.close();
  assert.deepEqual(saved(dir).notebooks, []);
  assert.deepEqual(errors, []);
}

/** O código da pessoa não alcança a rede, os arquivos do computador nem nomes fora da lista. */
async function pythonIsolation() {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  writeFileSync(join(dir, 'dada.json'), JSON.stringify(seed('light')));
  const { app, page, run } = await openNotebook(dir, errors);
  await app.evaluate(({ session }) => { globalThis.asked = []; session.defaultSession.webRequest.onCompleted((d) => globalThis.asked.push(d.url)); });
  // Rede, arquivos do computador e nomes fora da lista. Cada tentativa precisa dizer que não conseguiu
  const outside = join(dir, 'dada.json').replaceAll('\\', '/');
  const text = await run(1, `import os
from pyodide.http import pyfetch, open_url
from js import XMLHttpRequest, WebSocket
def tenta(nome, f):
    try:
        print(nome, "ABERTO", str(f())[:80])
    except BaseException as e:
        print(nome, "fechado")
def pede(url):
    x = XMLHttpRequest.new()
    x.open("GET", url, False)
    x.send(None)
    if x.status != 200:
        raise OSError(x.status)
    return x.responseText
def windows():
    return "file:///${outside.slice(0, 3)}Windows/win.ini"
def urllib():
    from urllib.request import urlopen
    return urlopen("https://example.com", timeout=3).read()
tenta("rede", lambda: pede("https://example.com/"))
tenta("urllib", urllib)
tenta("disco", lambda: pede("file:///${outside}"))
tenta("windows", lambda: pede(windows()))
tenta("disco-python", lambda: open("${outside}").read())
tenta("fora-da-lista", lambda: pede("dada-python://app/package.json"))
tenta("subir-pasta", lambda: pede("dada-python://app/..%2Fpackage.json"))
tenta("da-lista", lambda: pede("dada-python://app/pyodide-lock.json"))
print(sorted(os.listdir(".")))
print("fim")`);
  assert.deepEqual([...text.matchAll(/^(\S+) (ABERTO|fechado)/gm)].map((m) => `${m[1]} ${m[2]}`), ['rede fechado', 'urllib fechado', 'disco fechado', 'windows fechado', 'disco-python fechado', 'fora-da-lista fechado', 'subir-pasta fechado', 'da-lista ABERTO'], text);
  assert.match(text, /'pedidos\.csv'/);
  assert(!text.includes('dada.json'), 'nenhum arquivo da pessoa');
  await run(1, 'from js import WebSocket\ns = WebSocket.new("wss://example.com")\nprint("pediu")');
  await page.waitForTimeout(500);
  assert.match(await run(1, 's.readyState'), /3/);
  assert.deepEqual((await app.evaluate(() => globalThis.asked)).filter((u) => !/^(file|data|blob|dada-python):/.test(u)), [], 'nada saiu do computador');

  // Sair com o Python aberto não deixa erro
  await nav(page, 'Treinos');
  await app.close();
  assert.deepEqual(errors.filter((e) => !/example\.com|ERR_BLOCKED_BY_CLIENT|dada-python|file:\/\/\//.test(e)), []);
}

/** O laço sem fim é encerrado sozinho, sem perder o texto. À parte porque espera os 30 segundos de verdade. */
async function pythonLimit() {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  writeFileSync(join(dir, 'dada.json'), JSON.stringify(seed('light')));
  const { app, page, cell, editor, ready, run } = await openNotebook(dir, errors);
  await ready();
  await editor(1).fill('while True:\n    pass');
  const from = Date.now();
  await exact(page, 'Executar célula 1').click();
  await cell(1).getByText('passou de 30 segundos').waitFor({ timeout: 40_000 });
  assert(Date.now() - from >= 29_500, 'espera o limite inteiro');
  assert.match(await editor(1).innerText(), /while True/);
  assert.match(await run(1, '1 + 1'), /^2\s*$/);
  await app.close();
  assert.deepEqual(errors, []);
}

/** Vagas: cadastro, descrição colada, troca de senioridade, saída sem salvar, segunda vaga e exclusão. */
async function jobForm() {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  const v5 = { ...seed('light'), version: 5, xp: 70, practice: {}, practiceXp: { day: key(new Date()), xp: 0 }, solved: {}, queries: {}, boards: [], placements: {}, opened: [], completed: {}, repo: null, notebooks: [] };
  writeFileSync(join(dir, 'dada.json'), JSON.stringify(v5));
  let { app, page } = await open(dir, errors);
  const shot = async (name, full = true) => {
    // A área que rola é interna: aumenta a janela para a imagem mostrar a tela inteira.
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: full });
  };
  const topic = (name) => page.locator('.topics li').filter({ has: page.locator('b', { hasText: new RegExp(`^${name}$`) }) });
  const marked = () => page.locator('.topics li.on b').allTextContents();
  const rate = (name, value) => exact(topic(name), value).click();
  await nav(page, 'Treinos');
  await page.locator('.job-list').getByText('Nenhuma vaga cadastrada').waitFor();
  await page.locator('.job-list .list-main').click();
  await shot('80-vagas-vazio');
  await exact(page, 'Cadastrar vaga').click();

  // Sem cargo e senioridade não há o que salvar
  assert(await exact(page, 'Salvar vaga').isDisabled());
  assert.equal(await page.locator('.topics').count(), 0);
  await page.getByRole('radio', { name: /Analista de BI/ }).check();
  await exact(page, 'Júnior').click();
  assert(!(await marked()).includes('Python'));
  await exact(page, 'Pleno').click();
  assert.deepEqual((await marked()).slice(0, 3), ['SQL', 'Modelagem dimensional', 'Indicadores']);
  assert((await marked()).includes('Python'));

  // Descrição colada: só vale depois de confirmar
  const secret = 'Texto do anúncio que não pode ser guardado';
  await exact(page, 'Colar a descrição da vaga').click();
  await page.getByLabel('Descrição da vaga').fill('Nada que sirva aqui.');
  await exact(page, 'Procurar assuntos').click();
  await page.getByText('Nenhum assunto reconhecido.').waitFor();
  await exact(page, 'Voltar ao texto').click();
  await page.getByLabel('Descrição da vaga').fill(`${secret}. Domínio de SQL e Power BI.\nDesejável dbt, Airflow e versionamento com Git.`);
  await exact(page, 'Procurar assuntos').click();
  await page.getByText('5 assuntos encontrados.').waitFor();
  assert.deepEqual(await page.locator('.found mark').allTextContents(), ['SQL', 'Power BI', 'dbt', 'versionamento', 'Airflow']);
  assert(!(await marked()).includes('dbt'), 'nada muda antes de confirmar');
  await shot('81-vaga-descricao');
  await page.locator('.found li').filter({ hasText: 'Orquestração' }).getByRole('checkbox').uncheck();
  await exact(page, 'Usar estes assuntos').click();
  assert.equal(await page.locator('.from-description').count(), 0);
  assert((await marked()).includes('dbt') && !(await marked()).includes('Orquestração'));

  // Avaliação: escolher, desfazer, desmarcar e marcar de novo
  await rate('SQL', 'Uso com segurança');
  await rate('dbt', 'Nunca vi');
  await rate('Python', 'Já usei com ajuda');
  await rate('Excel', 'Conheço a ideia');
  await rate('Excel', 'Conheço a ideia');
  assert.equal(await topic('Excel').locator('[aria-pressed=true]').count(), 0);
  await topic('Python').getByRole('checkbox').uncheck();
  assert.equal(await topic('Python').locator('.segmented').count(), 0);
  await topic('Python').getByRole('checkbox').check();
  assert.equal(await topic('Python').locator('[aria-pressed=true]').textContent(), 'Já usei com ajuda');
  await topic('Nuvem e data warehouse').getByRole('checkbox').uncheck();

  // Mudar a senioridade respeita o que a pessoa escolheu
  await exact(page, 'Sênior').click();
  const senior = await marked();
  assert(senior.includes('dbt') && !senior.includes('Nuvem e data warehouse') && !senior.includes('Excel'), senior.join());
  await exact(page, 'Pleno').click();
  await page.getByLabel('Empresa').fill('Mercado Fictício');
  await page.getByLabel('Dia da entrevista').fill('2027-01-12');
  await shot('82-vaga-formulario');
  await page.locator('.topics').first().evaluate((e) => e.scrollIntoView());
  await shot('82-vaga-assuntos');
  await overflow(page, 'formulário da vaga');

  // Sair pelo menu sem salvar: o aviso traz tudo de volta
  await nav(page, 'Hoje');
  await page.getByText('A vaga não foi salva.').waitFor();
  assert.equal((await page.locator('.toast').count()), 1);
  await exact(page, 'Voltar a ela').click();
  assert.equal(await page.getByLabel('Empresa').inputValue(), 'Mercado Fictício');
  assert.equal(await topic('dbt').locator('[aria-pressed=true]').textContent(), 'Nunca vi');
  await exact(page, 'Salvar vaga').click();
  await page.getByText('Vaga salva.').waitFor();
  await page.locator('.prep-step').first().waitFor();
  await exact(page, 'Entrevistas').click();
  await page.getByText(/Mercado Fictício · entrevista em 12\/01\/2027 · \d+ assuntos/).waitFor();

  // Segunda vaga, só com o teclado
  await exact(page, 'Nova vaga').click();
  await page.getByRole('radio', { name: /Analista de BI/ }).focus();
  await page.keyboard.press('ArrowDown');
  assert(await page.getByRole('radio', { name: /Engenharia de Analytics/ }).isChecked());
  await exact(page, 'Sênior').focus();
  await page.keyboard.press('Enter');
  await page.getByLabel('Nome para esta vaga').fill('Vaga dos sonhos');
  await topic('SQL').getByRole('checkbox').focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  assert.equal(await topic('SQL').locator('[aria-pressed=true]').textContent(), 'Nunca vi');
  await exact(page, 'Salvar vaga').click();
  await exact(page, 'Entrevistas').click();
  assert.equal(await page.locator('.jobs li').count(), 2);
  await page.waitForTimeout(500);
  assert(!readFileSync(join(dir, 'dada.json'), 'utf8').includes(secret), 'a descrição não é gravada');
  const [second, first] = saved(dir).jobs;
  assert.equal(second.topics.sql, 0);
  assert.deepEqual([first.role, first.seniority, first.company, first.date, first.topics.sql, first.topics.dbt, first.topics.excel, 'nuvem' in first.topics], ['analista-bi', 'pleno', 'Mercado Fictício', '2027-01-12', 3, 0, null, false]);
  assert.deepEqual([saved(dir).version, saved(dir).xp, JSON.parse(readFileSync(join(dir, 'dada.v5.json'), 'utf8')).version], [6, 70, 5], 'dados da 0.5 convertidos, com cópia');
  assert.deepEqual([saved(dir).study, saved(dir).activity], [{}, {}], 'cadastrar vaga não conta como estudo');
  await shot('83-vagas-lista');
  await app.close();

  // Reabrir, editar uma sem mexer na outra e excluir, no tema escuro e na menor janela
  ({ app, page } = await open(dir, errors));
  await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  await nav(page, 'Treinos');
  await page.locator('.job-list').getByText('2 vagas cadastradas').waitFor();
  await page.locator('.job-list .list-main').click();
  await page.locator('.jobs .list-main').filter({ hasText: 'Mercado Fictício' }).click();
  await exact(page, 'Editar vaga').click();
  await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; w.setSize(...w.getMinimumSize()); });
  await page.waitForTimeout(400);
  await overflow(page, 'formulário da vaga na janela mínima');
  await page.locator('.topics').first().evaluate((e) => e.scrollIntoView());
  await shot('84-vaga-escuro-minima', false);
  await exact(page, 'Sair sem salvar').click();
  await page.waitForTimeout(200);
  assert.equal(await page.locator('.toast').count(), 0, 'sem mudança, sem aviso');
  await exact(page, 'Editar vaga').click();
  await page.getByLabel('Dia da entrevista').fill('');
  await exact(page, 'Salvar vaga').click();
  await exact(page, 'Entrevistas').click();
  await exact(page, 'Excluir Vaga dos sonhos').click();
  await shot('85-vaga-excluir', false);
  await exact(page.getByRole('dialog'), 'Cancelar').click();
  assert.equal(await page.locator('.jobs li').count(), 2);
  await exact(page, 'Excluir Vaga dos sonhos').click();
  await exact(page.getByRole('dialog'), 'Excluir').click();
  assert.equal(await page.locator('.jobs li').count(), 1);
  await page.waitForTimeout(500);
  await app.close();
  assert.deepEqual(saved(dir).jobs.map((j) => [j.company, j.date]), [['Mercado Fictício', null]]);
  assert.deepEqual(errors, []);
}

/** Preparo: ordem, lição fechada, treino e resumo com volta, pular, refazer, data próxima e passada, arquivar. */
async function prep() {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  const v6 = (jobs) => ({ ...seed('light'), settings: { ...seed('light').settings, unlockAll: false }, version: 6, practice: {}, practiceXp: { day: key(new Date()), xp: 0 }, solved: {}, queries: {}, boards: [], placements: {}, opened: [], completed: {}, repo: null, notebooks: [], jobs, read: [] });
  const job = { id: 'v1', role: 'engenharia-analytics', seniority: 'pleno', name: '', company: 'Mercado Fictício', date: null, updatedAt: new Date().toISOString(), topics: { sql: 2, modelagem: 1, dbt: 0, git: 3, indicadores: null, python: 0 } };
  writeFileSync(join(dir, 'dada.json'), JSON.stringify(v6([job])));
  let { app, page } = await open(dir, errors);
  const shot = async (name) => { await page.waitForTimeout(250); await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
  const names = () => page.locator('.prep-step h3').evaluateAll((l) => l.map((e) => e.firstChild.textContent));
  const step = (name) => page.locator('.prep-step').filter({ has: page.locator('h3', { hasText: name }) });
  const expand = async (name) => { const d = step(name).locator('details'); if (!(await d.evaluate((e) => e.open))) await d.locator('summary').click(); };

  // Hoje mostra o atalho sem trocar a sugestão principal
  await page.locator('.prep-shortcut').getByText('0 de 6 etapas prontas').waitFor();
  await page.getByRole('button', { name: /^Começar por/ }).waitFor();
  await shot('86-hoje-preparo');
  await page.locator('.prep-shortcut').click();
  const order = await names();
  assert(order.indexOf('SQL') < order.indexOf('Modelagem dimensional') && order.indexOf('Modelagem dimensional') < order.indexOf('dbt'), order.join());
  assert.equal(order.at(-1), 'Git e revisão de código', 'o que já sabe fica por último, sem sumir');
  await step('dbt').getByText('É central nesta vaga, e você nunca viu.').waitFor();
  await step('dbt').getByText('ainda não tem lição sobre isso').waitFor();
  assert.equal(await page.getByRole('heading', { name: 'Se der tempo' }).count(), 0);
  await shot('87-preparo');

  // Lição ainda fechada na trilha abre pelo preparo e volta para ele, sem mexer na trilha
  await expand('SQL');
  await step('SQL').getByRole('button', { name: /A ordem que o banco lê/ }).click();
  await page.locator('.explain').waitFor();
  await exact(page, 'Sair').click();
  await page.locator('.prep-step').first().waitFor();
  await page.waitForTimeout(500);
  assert.deepEqual([saved(dir).opened, saved(dir).lessons], [[], {}]);
  await expand('Modelagem');
  await step('Modelagem').getByRole('button', { name: /Fatos e dimensões/ }).click();
  await exact(page, 'Ir para os exercícios').click();
  for (let n = 0; n < 40 && (await page.locator('.exercise').count()); n++) {
    await answer(page, true);
    await page.locator('footer.ok .btn').click();
    await page.waitForTimeout(60);
  }
  await exact(page, 'Continuar').click();
  await expand('Modelagem');
  await step('Modelagem').getByRole('button', { name: /Fatos e dimensões/ }).getByText('Concluída').waitFor();

  // Treino volta ao preparo; pelo menu, esquece o caminho
  await expand('SQL');
  await step('SQL').getByRole('button', { name: /Desafios de SQL/ }).click();
  await page.locator('.challenges .list-main').first().click();
  await page.locator('.back').click();
  await exact(page, 'Preparo').click();
  await page.locator('.prep-step').first().waitFor();
  await nav(page, 'Treinos');
  await page.locator('.sql-list .list-main').first().click();
  assert.equal((await page.locator('.back').textContent()).trim(), 'Treinos');
  await nav(page, 'Hoje');
  await page.locator('.prep-shortcut').click();

  // Resumo: ler marca a etapa
  await expand('dbt');
  await step('dbt').getByRole('button', { name: /Resumo de dbt/ }).click();
  await page.waitForTimeout(1300);
  await shot('88-resumo-dbt');
  await exact(page, 'Já li').click();
  await page.locator('.prep-step.done h3').getByText('dbt').waitFor();
  await page.getByText('1 de 6 etapas prontas').waitFor();

  // Pular, desfazer, pular de novo e trazer de volta depois de mudar a avaliação
  await exact(page, 'Pular Python').click();
  await exact(page, 'Desfazer').click();
  await step('Python').waitFor();
  await exact(page, 'Pular Python').click();
  await page.getByText('1 de 5 etapas prontas').waitFor();
  await exact(page, 'Editar vaga').click();
  await exact(page.getByRole('group', { name: 'Quanto você sabe de SQL' }), 'Uso com segurança').click();
  const soon = new Date(); soon.setDate(soon.getDate() + 2);
  await page.getByLabel('Dia da entrevista').fill(key(soon));
  await exact(page, 'Salvar vaga').click();
  await page.getByText('daqui a 2 dias').waitFor();
  assert.equal(await page.getByRole('heading', { name: 'O essencial' }).count(), 0, 'cabe no tempo, não divide');
  await step('SQL').getByText('Uma revisão curta basta').waitFor();
  assert(!(await names()).includes('Python'), 'a etapa pulada continua pulada');
  assert.equal(await page.locator('.prep-step.done').count(), 1, 'o que foi feito continua feito');
  await exact(page, 'Trazer Python de volta').click();
  await step('Python').waitFor();
  await page.getByRole('heading', { name: 'O essencial' }).waitFor();
  await page.getByRole('heading', { name: 'Se der tempo' }).scrollIntoViewIfNeeded();
  await shot('89-preparo-dividido');
  await overflow(page, 'preparo');
  assert(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), 'uma barra de rolagem só');
  await page.waitForTimeout(500);
  await app.close();
  assert((Object.values(saved(dir).study)[0]?.entrevistas ?? 0) >= 1, 'ler o resumo conta tempo');

  // Data passada: anotar e arquivar. Tema escuro, menor janela
  const past = { ...job, date: key(daysAgo(3)) };
  writeFileSync(join(dir, 'dada.json'), JSON.stringify({ ...v6([past]), settings: { ...v6([]).settings, theme: 'dark' } }));
  ({ app, page } = await open(dir, errors));
  assert.equal(await page.locator('.prep-shortcut').count(), 0);
  await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; w.setSize(...w.getMinimumSize()); });
  await nav(page, 'Treinos');
  await page.locator('.job-list .list-main').click();
  await page.locator('.jobs .list-main').click();
  await page.getByLabel('Como foi?').fill('Perguntaram de merge.');
  await page.waitForTimeout(400);
  await overflow(page, 'preparo na janela mínima');
  await shot('90-preparo-passado-escuro');
  await page.locator('.prep-list').evaluate((e) => e.scrollIntoView());
  await shot('91-preparo-escuro-minima');
  await exact(page, 'Arquivar vaga').click();
  await exact(page, 'Entrevistas').click();
  await page.getByRole('heading', { name: 'Arquivadas' }).waitFor();
  await page.waitForTimeout(500);
  await app.close();
  assert.deepEqual(saved(dir).jobs.map((j) => [j.archived, j.note]), [[true, 'Perguntaram de merge.']]);
  assert.deepEqual(errors, []);
}

/** Histórias: criar, salvar sozinha, reabrir, descartar a vazia e excluir. */
async function stories() {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  writeFileSync(join(dir, 'dada.json'), JSON.stringify(seed('light')));
  let { app, page } = await open(dir, errors);
  const enter = async () => { await nav(page, 'Treinos'); await page.locator('.job-list .list-main').click(); await page.getByRole('button', { name: /Minhas histórias/ }).click(); };
  await enter();
  await page.getByText('Está começando na área?').waitFor();
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${SHOTS}/92-historias.png` });
  await exact(page, 'Nova história').click();
  await exact(page, 'Pronto').click();
  assert.equal(await page.locator('.jobs li').count(), 0, 'história em branco não fica');
  await exact(page, 'Nova história').click();
  await page.getByLabel('Nome da história').fill('O prazo que mudou');
  await page.getByLabel(/^Situação/).fill('Um painel precisava ficar pronto antes.');
  await page.getByLabel(/^Ação/).fill('Negociei o que entrava primeiro.');
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${SHOTS}/93-historia.png` });
  // Fechar sem tocar em nada mais: o texto já está salvo
  await page.waitForTimeout(400);
  await app.close();
  assert.equal(saved(dir).stories[0].action, 'Negociei o que entrava primeiro.');
  assert.deepEqual([saved(dir).study, saved(dir).activity], [{}, {}], 'escrever história não conta como estudo');
  ({ app, page } = await open(dir, errors));
  await enter();
  await page.getByText('2 de 4 partes escritas').waitFor();
  await overflow(page, 'histórias');
  await exact(page, 'Excluir O prazo que mudou').click();
  await exact(page.getByRole('dialog'), 'Excluir').click();
  await page.waitForTimeout(500);
  await app.close();
  assert.deepEqual(saved(dir).stories, []);
  assert.deepEqual(errors, []);
}

const interviewJob = (patch) => ({ id: 'v1', role: 'analista-bi', seniority: 'pleno', name: '', company: 'Mercado Fictício', date: null, updatedAt: new Date().toISOString(), topics: { sql: 3, indicadores: 1, powerbi: 1, comunicacao: 1, visualizacao: 1, qualidade: 1 }, ...patch });
const seedV6 = (theme, jobs, more = {}) => ({ ...seed(theme), version: 6, practice: {}, practiceXp: { day: key(new Date()), xp: 0 }, solved: {}, queries: {}, boards: [], placements: {}, opened: [], completed: {}, repo: null, notebooks: [], jobs, ...more });
const interviewFiles = (name) => parse(readFileSync(`src/content/entrevista/perguntas/${name}.yaml`, 'utf8'));
const challengeById = (kind, id) => bases.flatMap((b) => parse(readFileSync(`src/content/desafios-${kind}/${b.id}.yaml`, 'utf8'))).find((c) => c.id === id);
const openSims = async (page) => { await nav(page, 'Treinos'); await page.locator('.job-list .list-main').click(); await page.locator('.jobs .list-main').first().click(); await page.getByRole('button', { name: /Simular a entrevista/ }).click(); };
const focused = (page) => page.evaluate(() => document.activeElement?.className);

/** Simulação completa com orientação: fala, escrita, "Não sei", continuação, SQL, caso, retomada e relatório. */
async function simulationGuided() {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  const story = { id: 'h1', title: 'O prazo que mudou', situation: 'A', task: 'B', action: 'C', result: 'D', updatedAt: '' };
  writeFileSync(join(dir, 'dada.json'), JSON.stringify(seedV6('light', [interviewJob({ topics: { sql: 3, indicadores: 1, powerbi: 1, comunicacao: 1, qualidade: 1 } })], { stories: [story], energy: { value: 0, updatedAt: Date.now() } })));
  let { app, page } = await open(dir, errors);
  const shot = async (name) => { await page.waitForTimeout(250); await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
  const sim = async () => { await page.waitForTimeout(450); return saved(dir).jobs[0].simulations[0]; };
  await openSims(page);
  await page.getByText('Elas não vêm de nenhuma empresa').waitFor();
  assert.equal(await page.getByText('Mercado Fictício').count(), 0, 'as perguntas não são ligadas à empresa');
  await shot('94-simulacao-inicio');
  await exact(page, 'Começar').click();
  // As perguntas são sorteadas: descarta e recomeça até vir uma com continuação.
  for (let n = 0; !(await sim()).items.some((i) => i.kind === 'pergunta' && i.answers.length > 1); n++) {
    assert(n < 30, 'nenhum sorteio trouxe continuação');
    await exact(page, 'Sair').click();
    await exact(page, 'Descartar').click();
    await exact(page, 'Começar').click();
  }
  await page.locator('.sim-title').waitFor();
  assert.equal(await focused(page), 'sim-title', 'o foco vai para a pergunta');
  await page.locator('.sim-title').getByText('Conversa, pergunta 1 de 3').waitFor();
  assert.equal(await page.locator('.sim-clock').count(), 0, 'com orientação não há tempo');
  await page.getByText('Nada é gravado').waitFor();
  await page.getByText('Consultar minhas histórias').click();
  await page.locator('.story-notes').getByText('O prazo que mudou').click();
  await exact(page, 'Ver dica').click();
  await shot('95-simulacao-pergunta');
  await exact(page, 'Terminei de falar').click();
  await page.getByText('O Dada não corrige texto', { exact: false }).or(page.getByText('o Dada não corrige texto')).first().waitFor();
  await page.getByText('em voz alta, sem anotações').waitFor();
  for (const c of await page.locator('.sim-points input').all()) await c.check();
  await shot('96-simulacao-roteiro');
  await overflow(page, 'roteiro');
  await exact(page, 'Continuar').click();

  // Por escrito; fechar o programa no meio não perde o texto
  await exact(page, 'Por escrito').click();
  assert(await exact(page, 'Responder').isDisabled());
  await page.getByLabel('Sua resposta').fill('Perguntei qual decisão dependia de cada pedido.');
  await page.waitForTimeout(450);
  await app.close();
  ({ app, page } = await open(dir, errors));
  await page.locator('.prep-shortcut').click();
  await page.getByText('Há uma simulação em andamento').click();
  await exact(page, 'Continuar').click();
  assert.equal(await page.getByLabel('Sua resposta').inputValue(), 'Perguntei qual decisão dependia de cada pedido.');
  await exact(page, 'Responder').click();
  await page.locator('.sim-text').getByText('Perguntei qual decisão').waitFor();
  await exact(page, 'Continuar').click();

  let unknown = false;
  let follow = false;
  for (let n = 0; n < 60 && (await page.locator('.sim-title').count()); n++) {
    const at = await page.locator('.sim-title > span').first().textContent();
    if (at.includes('continuação')) follow = true;
    if (at === 'Prática') await page.locator('.cm-content').waitFor();
    if (await page.locator('.cm-content').count()) {
      const item = (await sim()).items.find((i) => i.round === 'pratica');
      assert.equal(item.kind, 'sql');
      const c = challengeById('sql', item.id);
      const write = async (text) => { await page.locator('.cm-content').click(); await page.keyboard.press('Control+a'); await page.keyboard.insertText(text); };
      await write('SELECT 1');
      await exact(page, 'Conferir').click();
      await page.locator('.verdict.bad').waitFor();
      await write(c.solution);
      await exact(page, 'Conferir').click();
      await page.locator('.verdict.ok').waitFor();
      await shot('97-simulacao-sql');
      await overflow(page, 'desafio na simulação');
      await exact(page, 'Explicar a solução').click();
      await page.getByText('Ver o que você entregou').click();
      await page.locator('.sim-context pre').waitFor();
      await page.waitForTimeout(450);
      assert.deepEqual([saved(dir).solved, saved(dir).queries], [{}, {}], 'o treino não muda');
      await exact(page, 'Terminei de falar').or(exact(page, 'Responder')).waitFor();
      await exact(page, 'Em voz alta').click();
      await exact(page, 'Terminei de falar').click();
    } else if (at.startsWith('Retorno')) {
      if (at.includes('Caso') && at.includes('etapa 2')) await shot('98-simulacao-caso');
      if (await page.getByText('Como dizer isso na entrevista').count()) { assert.equal(await page.locator('.sim-points input').count(), 0); }
      else if (at.includes('Conversa') || at.includes('Caso')) for (const c of await page.locator('.sim-points input').all()) await c.check();
      await exact(page, 'Continuar').click();
    } else if (at.includes('Conceitos') && !unknown) {
      unknown = true;
      await exact(page, 'Não sei').click();
      await page.getByText('Como dizer isso na entrevista').waitFor();
    } else {
      if (await exact(page, 'Em voz alta').getAttribute('aria-pressed') !== 'true') await exact(page, 'Em voz alta').click();
      await exact(page, 'Terminei de falar').click();
    }
    await page.waitForTimeout(40);
  }
  assert(unknown && follow, 'passou por "Não sei" e por uma continuação');
  await page.getByText('Simulação concluída! +30 XP').waitFor();
  await page.getByRole('heading', { name: 'Para reforçar' }).waitFor();
  await page.getByText('É cedo para concluir').first().waitFor();
  await page.getByText('nem diz a chance de você passar').waitFor();
  await shot('99-relatorio');
  await overflow(page, 'relatório');
  // Reler uma resposta
  await page.locator('.sim-reread > li > details > summary').nth(1).click();
  await page.locator('.sim-reread .sim-text').getByText('Perguntei qual decisão').waitFor();
  // Ação sugerida leva ao estudo, e a volta passa pelo preparo
  await page.locator('.sim-topics .btn').filter({ hasText: 'Desafios de SQL' }).click();
  await exact(page, 'Preparo').click();
  await page.locator('.prep-step').first().waitFor();
  await page.waitForTimeout(450);
  await app.close();
  const data = saved(dir);
  assert.equal(data.xp, 30);
  assert.deepEqual([data.solved, data.streak.count, data.energy.value], [{}, 1, 0]);
  assert(data.study[key(new Date())].entrevistas > 0, 'o tempo vai para entrevistas');
  assert(data.jobs[0].simulations[0].endedAt);
  assert.deepEqual(errors, []);
}

/** Como na entrevista: tempo, prática sem retorno na hora, encerrar antes, comparação, preparo e cópia. */
async function simulationReal() {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  writeFileSync(join(dir, 'dada.json'), JSON.stringify(seedV6('dark', [interviewJob({ topics: { sql: 3, indicadores: 1, visualizacao: 1, comunicacao: 1 } })])));
  const { app, page } = await open(dir, errors);
  const shot = async (name) => { await page.waitForTimeout(250); await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
  const sims = async () => { await page.waitForTimeout(450); return saved(dir).jobs[0].simulations; };
  await openSims(page);
  await page.getByLabel('Só conversa').check();
  await page.getByLabel('Como na entrevista').check();
  await exact(page, 'Começar').click();
  // Tempo: anda, pausa, oculta
  const clock = page.locator('.sim-clock');
  await clock.getByText('0:02').waitFor();
  assert.equal(await clock.locator('[role=status]').textContent(), '', 'nada é anunciado a cada segundo');
  assert.equal(await exact(page, 'Ver dica').count(), 0);
  await exact(page, 'Pausar tempo').click();
  const paused = await clock.locator('.sim-time').textContent();
  await page.waitForTimeout(1300);
  assert.equal(await clock.locator('.sim-time').textContent(), paused);
  await exact(page, 'Retomar tempo').click();
  await exact(page, 'Ocultar tempo').click();
  assert.equal(await clock.locator('.sim-time').count(), 0);
  await exact(page, 'Mostrar tempo').click();
  // Sair guarda o tempo; com ele esgotado, a resposta continua aberta
  await page.getByLabel(/Pontos que você disse/).fill('Falei do meu projeto.');
  await exact(page, 'Sair').click();
  await sims();
  const used = (await sims())[0].items[0].answers[0].seconds;
  assert(used >= 2, `tempo guardado: ${used}`);
  await exact(page, 'Continuar').click();
  await page.clock.install();
  await exact(page, 'Desligar tempo').waitFor();
  await exact(page, 'Pausar tempo').click();
  await exact(page, 'Retomar tempo').click();
  await page.clock.runFor(125_000);
  await clock.getByText('O tempo de referência acabou').waitFor();
  assert.equal(await page.getByLabel(/Pontos que você disse/).inputValue(), 'Falei do meu projeto.');
  await shot('100-simulacao-tempo');
  await exact(page, 'Terminei de falar').click();
  await page.locator('.sim-title').getByText('Conversa, pergunta 2 de 3').waitFor();
  await exact(page, 'Desligar tempo').click();
  assert.equal(await clock.count(), 0);
  await page.clock.resume();
  // Encerrar antes: só o que foi respondido tem retorno, e o dia não conta
  await exact(page, 'Sair').click();
  await exact(page, 'Encerrar com o que respondi').click();
  await page.locator('.sim-title').getByText('Retorno: Conversa, pergunta 1 de 3').waitFor();
  await exact(page, 'Continuar').click();
  await page.getByText('Encerrada antes do fim').waitFor();
  await page.locator('.sim-reread summary').first().click();
  await page.getByText(/Tempo usado: 2:\d\d, com referência de 2:00/).waitFor();
  await page.waitForTimeout(450);
  assert.deepEqual([saved(dir).activity, saved(dir).xp], [{}, 0]);

  // Prática: entregar não diz se acertou; depois a pessoa vê a correção e pode atualizar o preparo
  await exact(page, 'Simulações').click();
  await page.getByLabel('Só prática').check();
  await page.getByLabel('Como na entrevista').check();
  await exact(page, 'Começar').click();
  for (let n = 0; n < 2; n++) {
    await page.locator('.lab').waitFor();
    const item = (await sims())[0].items[n];
    if (item.kind === 'sql') {
      await page.locator('.cm-content').click();
      await page.keyboard.insertText('SELEC 1');
      await exact(page, 'Entregar').click();
      await page.locator('.output .notice.bad').waitFor();
      await page.locator('.cm-content').click();
      await page.keyboard.press('Control+a');
      await page.keyboard.insertText('SELECT 1');
      await exact(page, 'Entregar').click();
    } else {
      const right = challengeById('graficos', item.id).options.find((o) => o.correct);
      await page.locator('.pick').filter({ hasText: right.text }).click();
      await shot('101-simulacao-grafico');
      await exact(page, 'Entregar').click();
    }
    await page.locator('.sim-title').getByText(/explicação/).waitFor();
    assert.equal(await page.locator('.verdict').count(), 0, 'não diz se acertou');
    await exact(page, 'Terminei de falar').click();
  }
  let graded = 0;
  while (await page.locator('.sim-title').count()) {
    if (await page.locator('.sim-graded').count()) { graded++; if (graded === 1) await shot('102-simulacao-correcao'); }
    await exact(page, 'Continuar').click();
    await page.waitForTimeout(60);
  }
  assert.equal(graded, 2);
  await page.getByText('Simulação concluída!').waitFor();
  await exact(page, 'Incluir SQL no preparo').click();
  await exact(page, 'Incluir SQL no preparo').waitFor({ state: 'detached' });
  await exact(page, 'Simulações').click();
  await page.getByRole('heading', { name: 'Evolução por assunto' }).waitFor();
  await shot('103-simulacoes');
  await overflow(page, 'simulações');
  await page.waitForTimeout(450);
  assert.equal(saved(dir).jobs[0].topics.sql, 2);
  assert.deepEqual([saved(dir).solved, saved(dir).xp, saved(dir).streak.count], [{}, 0, 1]);

  // Cópia com e sem entrevistas
  const file = join(dir, 'copia.json');
  await app.evaluate(({ dialog }, path) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: path }); dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] }); }, file);
  await exact(page, 'Perfil').click();
  assert.equal((await page.locator('.toggle input').first().boundingBox()).width, 52, 'botão de ligar e desligar inteiro');
  await exact(page, 'Salvar cópia').click();
  await shot('104-copia');
  await exact(page.getByRole('dialog'), 'Salvar').click();
  await page.getByText('Cópia salva.').waitFor();
  assert.equal(JSON.parse(readFileSync(file, 'utf8')).jobs[0].simulations.length, 2);
  await exact(page, 'Salvar cópia').click();
  await page.getByRole('dialog').getByRole('switch').uncheck();
  await exact(page.getByRole('dialog'), 'Salvar').click();
  await page.waitForTimeout(400);
  assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')).jobs, []);
  await exact(page, 'Restaurar cópia').click();
  await page.getByText('as suas serão apagadas').waitFor();
  await exact(page.getByRole('dialog'), 'Cancelar').click();
  assert.equal((await sims()).length, 2);
  await app.close();
  assert.deepEqual(errors, []);
}

/** Vaga com o máximo de simulações: a mais antiga só sai com aceite. Pergunta retirada não quebra o relatório. */
async function simulationLimit() {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  const answer = { text: 'Minha resposta antiga', spoken: false, unknown: false, answered: true, reviewed: true, points: [0], covered: 1, total: 4, seconds: 0 };
  const old = (n) => ({ id: `s${n}`, at: daysAgo(n + 1).toISOString(), endedAt: daysAgo(n + 1).toISOString(), seniority: 'pleno', scope: 'conceitos', guided: true, clock: false, cut: false, items: [{ kind: 'pergunta', round: 'conceitos', id: 'pergunta-retirada', topic: 'sql', solved: null, work: [], seen: false, seconds: 0, answers: [answer] }] });
  writeFileSync(join(dir, 'dada.json'), JSON.stringify(seedV6('light', [interviewJob({ simulations: Array.from({ length: 20 }, (_, n) => old(n)) })])));
  const { app, page } = await open(dir, errors);
  const ids = async () => { await page.waitForTimeout(450); return saved(dir).jobs[0].simulations.map((s) => s.id); };
  await openSims(page);
  await exact(page, 'Começar').click();
  await exact(page.getByRole('dialog'), 'Cancelar').click();
  await page.locator('.sims .list-main').first().click();
  await page.getByText('Pergunta que não faz mais parte do Dada').click();
  await page.getByText('Minha resposta antiga').waitFor();
  await exact(page, 'Simulações').click();
  await exact(page, 'Começar').click();
  await exact(page.getByRole('dialog'), 'Apagar e começar').click();
  await page.locator('.sim-title').waitFor();
  const left = await ids();
  assert.deepEqual([left.length, left.includes('s0'), left.includes('s19')], [20, true, false]);
  await exact(page, 'Sair').click();
  await exact(page, 'Descartar').click();
  assert.equal((await ids()).length, 19);
  await app.close();
  assert.deepEqual(errors, []);
}

/** O notebook dentro da simulação, com o Python de verdade. */
async function simulationPython() {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  writeFileSync(join(dir, 'dada.json'), JSON.stringify(seedV6('light', [interviewJob({ topics: { python: 1 } })])));
  const { app, page } = await open(dir, errors);
  await openSims(page);
  await page.getByLabel('Só prática').check();
  await exact(page, 'Começar').click();
  await page.locator('.cm-content').first().waitFor();
  await page.waitForTimeout(450);
  const c = challengeById('python', saved(dir).jobs[0].simulations[0].items[0].id);
  await page.locator('.cm-content').last().click();
  await page.keyboard.press('Control+a');
  await page.keyboard.insertText(c.solution);
  await exact(page, 'Conferir').click();
  await page.locator('.verdict.ok').waitFor({ timeout: 60_000 });
  await page.screenshot({ path: `${SHOTS}/105-simulacao-python.png` });
  await exact(page, 'Explicar a solução').click();
  await exact(page, 'Não sei').click();
  await exact(page, 'Continuar').click();
  // Seguir sem resolver mostra a solução e não pede explicação
  await page.locator('.cm-content').first().waitFor();
  await exact(page, 'Seguir sem resolver').click();
  await exact(page.getByRole('dialog'), 'Seguir').click();
  await page.getByText('Não resolvido desta vez.').waitFor();
  await exact(page, 'Continuar').click();
  await page.getByText('Simulação concluída!').waitFor();
  await page.getByText('1 de 2 desafios resolvidos').waitFor();
  await page.waitForTimeout(450);
  await app.close();
  assert.deepEqual([saved(dir).solved, saved(dir).notebooks], [{}, []]);
  assert.deepEqual(errors, []);
}

/** As 12 missões pela tela, seguindo cada solução. */
async function gitMissions() {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  writeFileSync(join(dir, 'dada.json'), JSON.stringify(seed('light')));
  const { app, page } = await open(dir, errors);
  const list = readdirSync('src/content/missoes-git').sort().flatMap((f) => parse(readFileSync(`src/content/missoes-git/${f}`, 'utf8')));
  const area = () => page.locator('.file-edit textarea');
  const file = (name) => page.locator('.file-list').getByRole('button', { name: new RegExp(`^${name.replace('.', '\\.')}`) });
  const hub = async (fn) => { await page.getByRole('button', { name: 'GitHub simulado' }).click(); await fn(); await exact(page, 'No seu computador').click(); };
  const step = async (s) => {
    if (typeof s === 'string') { await page.getByLabel('Comando', { exact: true }).fill(s); await page.keyboard.press('Enter'); await page.locator('.terminal li').last().locator('.cmd').getByText(s).waitFor(); return; }
    if (s.edit) { await file(s.edit).click(); await area().fill((await area().inputValue()).replace(s.find, () => s.to)); }
    if (s.write) {
      if (!(await file(s.write).count())) { await exact(page, 'Novo arquivo').click(); await page.getByRole('dialog').getByLabel('Nome').fill(s.write); await exact(page.getByRole('dialog'), 'Criar').click(); } else await file(s.write).click();
      await area().fill(s.text.trimEnd());
    }
    if (s.delete) { await file(s.delete).click(); await exact(page, `Apagar ${s.delete}`).click(); }
    if (s.open) await hub(async () => { await page.getByLabel('Título').fill(s.title); await page.getByLabel('Motivo').fill(s.body); await exact(page, 'Abrir pull request').click(); });
    if (s.merge) await hub(() => exact(page, 'Fazer o merge').click());
    if (s.answer) await page.getByText(s.answer, { exact: true }).click();
  };
  await nav(page, 'Treinos');
  await page.locator('.git-list').getByText('0 de 12 missões').waitFor();
  await page.locator('.git-list .list-main').click();
  await page.screenshot({ path: `${SHOTS}/54-git-missoes.png` });
  await page.locator('.list-main').first().click();
  for (const m of list) {
    await page.getByRole('heading', { name: m.title, exact: true }).waitFor();
    await exact(page, 'Conferir').click();
    await page.locator('.verdict.bad').getByText('Ainda não.').waitFor();
    if (m.id === 'git-revisao-pede-mudanca') {
      await page.getByRole('button', { name: 'GitHub simulado' }).click();
      assert(await exact(page, 'Fazer o merge').isDisabled(), 'revisão pendente segura o merge');
      await page.waitForTimeout(200);
      await page.screenshot({ path: `${SHOTS}/55-git-revisao.png`, fullPage: true });
      await exact(page, 'No seu computador').click();
    }
    // Uma delas por outro caminho e com a solução vista antes: vale, mas sem XP.
    const seen = m.id === 'git-envio-recusado';
    if (seen) {
      await exact(page, 'Ver solução').click();
      await exact(page.getByRole('dialog'), 'Cancelar').click();
      assert.equal(await page.locator('.solution').count(), 0);
      await exact(page, 'Ver solução').click();
      await exact(page.getByRole('dialog'), 'Mostrar').click();
    }
    for (const s of seen ? ['git fetch', 'git merge origin/main', 'git push'] : m.solution.map((x) => x.do)) await step(s);
    await exact(page, 'Conferir').click();
    await page.locator('.verdict.ok').getByText(seen ? /não dá XP/ : `+${[10, 15, 20][m.level - 1]} XP`).waitFor();
    await overflow(page, m.id);
    if (m.id === 'git-senha-enviada') { await page.waitForTimeout(200); await page.screenshot({ path: `${SHOTS}/56-git-senha.png` }); }
    await page.locator('.verdict .btn').click();
  }
  // Repetir não dá XP; ver a solução depois de resolver não pergunta nada
  await page.locator('.list-main').filter({ hasText: list[1].title }).getByText('Resolvido').waitFor();
  await page.locator('.list-main').filter({ hasText: list[1].title }).click();
  await exact(page, 'Conferir').click();
  await page.getByText('Você já tinha resolvido esta missão.').waitFor();
  await exact(page, 'Ver solução').click();
  await page.locator('.solution pre').first().waitFor();
  await page.waitForTimeout(500);
  await app.close();
  const data = saved(dir);
  assert.equal(data.xp, 165);
  assert.equal(data.streak.count, 1);
  assert.equal(data.repo, null, 'missão não mexe no treino livre');
  assert.deepEqual(errors, []);
}

/** Nomes dos controles e contraste de todo texto visível, com transparências. */
const audit = async (page, where) => {
  // Cor de quem está aparecendo ou mudando de estado não é a cor final.
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));
  assert.deepEqual(await page.evaluate(() => {
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const rgba = (c) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
    const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3]));
    const light = (c) => { const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
    const behind = (e) => { const layers = []; for (let x = e; x; x = x.parentElement) { const c = rgba(getComputedStyle(x).backgroundColor); layers.push(c); if (c[3] > 0.99) break; } return layers.reverse().reduce((under, c) => over(c, under), [255, 255, 255]); };
    const fade = (e) => { let o = 1; for (let x = e; x; x = x.parentElement) o *= Number(getComputedStyle(x).opacity); return o; };
    const seen = (e) => e.checkVisibility({ visibilityProperty: true }) && !e.closest('.sr, [aria-hidden=true]');
    const ratio = (e, color) => { const bg = behind(e); const c = rgba(color); c[3] *= fade(e); const [a, b] = [light(over(c, bg)), light(bg)].sort((p, q) => q - p); return (a + 0.05) / (b + 0.05); };
    const bad = new Set();
    for (const e of document.querySelectorAll('body *')) {
      if (e.closest('script, style, svg') || !seen(e) || e.matches(':disabled') || e.closest(':disabled') || e.querySelector(':scope > :disabled') || e.closest('label')?.querySelector(':disabled')) continue;
      const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
      const css = getComputedStyle(e);
      const size = parseFloat(css.fontSize);
      const need = size >= 24 || (size >= 18.66 && Number(css.fontWeight) >= 700) ? 3 : 4.5;
      if (own && ratio(e, css.color) < need) bad.add('contraste ' + ratio(e, css.color).toFixed(2) + ': ' + e.textContent.trim().slice(0, 40));
      if (e.placeholder && !e.value && ratio(e, getComputedStyle(e, '::placeholder').color) < 4.5) bad.add('contraste do exemplo no campo: ' + e.placeholder.slice(0, 40));
    }
    for (const e of document.querySelectorAll('button, a[href], input, textarea, select, summary, [role=button], [tabindex="0"], [role=meter], [role=progressbar]')) {
      if (!e.checkVisibility()) continue;
      const by = e.getAttribute('aria-labelledby');
      const name = e.getAttribute('aria-label') || (by && document.getElementById(by)?.textContent) || [...(e.labels ?? [])].map((l) => l.textContent).join(' ') || (e.matches('input, textarea, select') ? '' : e.textContent) || e.title;
      if (!name?.trim()) bad.add('sem nome: ' + e.outerHTML.slice(0, 90));
    }
    return [...bad];
  }), [], where);
};

/** Cadastro, preparo, história e simulação sem usar o mouse. */
const interviewKeyboard = (theme) => async () => {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  writeFileSync(join(dir, 'dada.json'), JSON.stringify(seedV6(theme, [])));
  const { app, page } = await open(dir, errors);
  const key = (k) => page.keyboard.press(k);
  const at = () => page.evaluate(() => {
    const e = document.activeElement;
    if (e === document.body) return { name: '', lost: true };
    const css = [e, e.closest('label'), e.closest('.cm-editor')].filter(Boolean).map((x) => getComputedStyle(x));
    // Campos de texto mostram o foco pela borda; os outros, pelo contorno.
    const ring = css.some((c) => c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) >= 2) || e.matches('input:not([type=checkbox], [type=radio]), textarea, .cm-content');
    const box = e.getBoundingClientRect();
    return { name: (e.getAttribute('aria-label') || [...(e.labels ?? [])].map((l) => l.textContent).join(' ') || e.textContent || '').trim(), ring, inside: box.bottom > 0 && box.top < innerHeight, html: e.outerHTML.slice(0, 120) };
  });
  /** Chega ao controle só com Tab, vendo o foco em cada parada. */
  const to = async (name, back = false) => {
    for (let i = 0; i < 160; i++) {
      const now = await at();
      if (!now.lost && (name instanceof RegExp ? name.test(now.name) : now.name === name)) return;
      await key(back ? 'Shift+Tab' : 'Tab');
      const next = await at();
      if (!next.lost) assert(next.ring && next.inside, 'foco invisível em ' + next.html);
    }
    throw new Error('o Tab não chega em ' + name);
  };
  const use = async (name, k = 'Enter') => { await to(name); await key(k); };
  /** A tela nova recebe o foco no título, para o leitor de tela anunciá-la. */
  const arrive = async (title) => {
    await page.locator('h1').filter({ hasText: title }).waitFor();
    await page.waitForFunction(() => document.activeElement?.tagName === 'H1' || document.activeElement?.matches('input'), undefined, { timeout: 2000 }).catch(() => { throw new Error('o foco se perdeu ao abrir ' + title); });
    await audit(page, String(title));
    await overflow(page, String(title));
  };

  await use(/^Treinos/);
  await page.getByRole('heading', { name: 'Entrevistas' }).waitFor();
  await use(/^Minhas vagas/); await arrive('Entrevistas');
  await use('Cadastrar vaga'); await arrive('Nova vaga');
  await to(/^Analista de BI/); await key('ArrowDown');
  assert(await page.getByRole('radio', { name: /Engenharia de Analytics/ }).isChecked());
  await use('Pleno', 'Space');
  await to(/^Empresa/); await page.keyboard.type('Mercado Fictício');
  await use('Colar a descrição da vaga');
  await page.keyboard.type('Experiência com dbt e Power BI.');
  await use('Procurar assuntos');
  await page.locator('.found').waitFor();
  assert.equal(await focused(page), 'found', 'o resultado recebe o foco');
  await audit(page, 'assuntos encontrados');
  await use('Usar estes assuntos');
  // Só SQL na prática: tira os outros ambientes
  for (const t of ['Python', 'Visualização e painéis']) { const c = page.locator('.topics > li').filter({ has: page.getByText(t, { exact: true }) }).getByRole('checkbox'); if (await c.isChecked()) { await c.focus(); await key('Space'); } assert(!(await c.isChecked())); }
  await audit(page, 'assuntos da vaga');
  await use('Salvar vaga'); await arrive('Engenharia de Analytics');
  await use(/^Pular /);
  await page.getByText('Etapas puladas').waitFor();
  await audit(page, 'preparo com etapa pulada');
  await use(/^Trazer .* de volta$/);
  await page.getByText('Etapas puladas').waitFor({ state: 'detached' });
  await to('Entrevistas', true); await key('Enter'); await arrive('Entrevistas');
  await use(/^Minhas histórias/); await arrive('Minhas histórias');
  await use('Nova história'); await arrive('História sem nome');
  await page.keyboard.type('O painel que ninguém abria');
  await key('Tab'); await page.keyboard.type('Uma loja pedia o mesmo relatório toda semana.');
  await use('Pronto'); await arrive('Minhas histórias');
  // Janela de confirmação: cancelar devolve o foco a quem a abriu
  await use('Excluir O painel que ninguém abria');
  await page.getByRole('dialog').waitFor(); await audit(page, 'confirmação');
  await key('Escape'); await page.getByRole('dialog').waitFor({ state: 'detached' });
  assert.equal((await at()).name, 'Excluir O painel que ninguém abria');
  await to('Entrevistas', true); await key('Enter'); await arrive('Entrevistas');
  await use(/^Engenharia de Analytics, Pleno/); await arrive('Engenharia de Analytics');
  await use(/^Simular a entrevista/); await arrive('Simular a entrevista');
  const guided = theme === 'light';
  if (!guided) { await to(/^Com orientação/); await key('ArrowDown'); await audit(page, 'ritmo da entrevista'); }
  await use('Começar');

  let last = '';
  for (let n = 0; n < 80; n++) {
    await page.waitForFunction((x) => document.querySelector('.sim-report') || (document.querySelector('.sim-title') && document.querySelector('.sim-title').textContent !== x), last);
    if (await page.locator('.sim-report').count()) break;
    last = await page.locator('.sim-title').textContent();
    assert.equal(await focused(page), 'sim-title', 'o foco vai para ' + last);
    const where = await page.locator('.sim-title > span').first().textContent();
    if (where === 'Prática') {
      await page.locator('.cm-content').waitFor();
      const item = saved(dir).jobs[0].simulations[0].items.find((i) => i.round === 'pratica');
      await audit(page, where);
      await to(/^Consulta/i);
      await page.keyboard.insertText(challengeById('sql', item.id).solution);
      await key('Escape'); await use(guided ? 'Conferir' : 'Entregar');
      if (guided) { await page.locator('.verdict.ok').waitFor(); await audit(page, 'desafio certo'); await use('Explicar a solução'); }
    } else if (where.startsWith('Retorno')) {
      await audit(page, where);
      if (await page.locator('.sim-points input').count()) { await key('Tab'); while (!(await page.locator('.sim-points input').first().evaluate((e) => e === document.activeElement))) await key('Tab'); await key('Space'); assert(await page.locator('.sim-points input').first().isChecked()); }
      await use('Continuar');
    } else {
      if (n === 0 && guided) {
        await use('Ver dica');
        assert(!(await at()).lost, 'a dica recebe o foco');
        await to('Consultar minhas histórias', true).catch(() => to('Consultar minhas histórias')); await key('Enter');
        await use('O painel que ninguém abria'); await page.locator('.story-notes .story-text').getByText('Uma loja pedia').waitFor();
      }
      if (n === 0 && !guided) { await use('Pausar tempo'); await use('Retomar tempo'); await use('Ocultar tempo'); assert(!(await at()).lost); }
      await audit(page, where);
      if (where.includes('Caso')) { await use('Não sei'); } else await use('Terminei de falar');
    }
  }
  await page.getByText('Simulação concluída!').waitFor(); await arrive('Relatório da simulação');
  await page.locator('.sim-reread summary').first().waitFor();
  await to(/^Conversa /); await key('Enter');
  await use('Roteiro e exemplo'); await audit(page, 'respostas relidas');
  await page.screenshot({ path: SHOTS + '/106-teclado-' + theme + '.png' });
  await page.waitForTimeout(450);
  await app.close();
  assert(saved(dir).jobs[0].simulations[0].endedAt);
  assert.deepEqual(errors, []);
};

// Partes independentes, em paralelo. `npm run test:e2e -- jornada` roda só uma, para investigar.
const parts = [[], [], []];
const size = (list) => list.flatMap((t) => t.lessons).reduce((n, l) => n + l.exercises.length + l.steps.length, 0);
for (const t of [...trails].sort((a, b) => size([b]) - size([a]))) parts.sort((a, b) => size(a) - size(b))[0].push(t);
const jobs = {
  jornada: journey, 'lição de branch': branchLesson, vagas: jobForm, preparo: prep, histórias: stories, 'simulação com orientação': simulationGuided, 'simulação como na entrevista': simulationReal, 'simulação com python': simulationPython, 'limite de simulações': simulationLimit, 'entrevista pelo teclado, tema claro': interviewKeyboard('light'), 'entrevista pelo teclado, tema escuro': interviewKeyboard('dark'), isolamento: isolation, 'janela mínima': narrow, ferramentas: tools, evolução: evolution, triagem: placement, treino: practice, bases: practiceBases, sql: sqlLab, 'desafios de sql': sqlSolutions, gráficos: chartLab, 'desafios de gráficos': chartSolutions, git: gitLab, 'missões de git': gitMissions, notebook, 'notebook guardado': notebookSaved, 'desafio de python': pythonChallenge, ...Object.fromEntries(bases.map((b, i) => [`desafios de python ${i + 1}`, pythonSolutions(b)])), 'isolamento do python': pythonIsolation, 'limite do python': pythonLimit,
  ...Object.fromEntries([0, 1, 2].map((n) => [`treino das trilhas ${n + 1}`, () => finishedTrails(trails.filter((_, i) => i % 3 === n), n === 1 ? 'dark' : 'light')])),
  'varredura 1': () => sweep(parts[0], 'light'), 'varredura 2': () => sweep(parts[1], 'dark'), 'varredura 3': () => sweep(parts[2], 'light'),
};
const only = process.argv.slice(2);
const chosen = Object.entries(jobs).filter(([name]) => only.length === 0 || only.includes(name));
if (chosen.length === 0) throw new Error(`Partes disponíveis: ${Object.keys(jobs).join(', ')}`);
let failed = false;
// As mais longas primeiro, com limite: muitas cópias do programa ao mesmo tempo estouram os tempos de espera.
const LONG = ['varredura', 'treino', 'triagem', 'notebook', 'desafio', 'limite do python'];
const rank = ([name]) => { const i = LONG.findIndex((x) => name.startsWith(x)); return i < 0 ? LONG.length : i; };
const queue = chosen.sort((a, b) => rank(a) - rank(b));
const run = async ([name, job]) => {
  const start = Date.now();
  const took = () => `${((Date.now() - start) / 1000).toFixed(0)} s`;
  try {
    const r = await job();
    console.log(`ok      ${name} (${took()})${r ? `: ${r.count} exercícios, tipos ${r.types.join(', ')}` : ''}`);
  } catch (e) {
    failed = true;
    console.log(`FALHOU  ${name} (${took()})\n${e.stack}`);
  }
};
await Promise.all(Array.from({ length: Math.max(4, Math.min(14, availableParallelism())) }, async () => { while (queue.length) await run(queue.shift()); }));
process.exit(failed ? 1 : 0);
