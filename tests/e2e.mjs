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

const seed = (theme) => ({ app: 'dada', version: 1, name: '', xp: 0, streak: { count: 0, best: 0, lastDay: null, freezes: 1 }, energy: { value: 5, updatedAt: Date.now() }, activity: {}, lessons: {}, challenges: {}, perfects: 0, reviews: 0, memory: {}, achievements: {}, decks: [], cards: [], maps: [], settings: { theme, energy: true, unlockAll: true, sound: false, dailyGoal: 30 } });

/** Na menor janela permitida, com os números mais largos, a barra precisa caber inteira. */
async function narrow() {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  const day = new Date();
  const lastDay = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
  const memory = Object.fromEntries([...allLessons].flatMap((l) => l.exercises.map((e) => [`${l.id}/${e.id}`, { stability: 1, dueAt: '2026-01-01T00:00:00.000Z' }])));
  writeFileSync(join(dir, 'dada.json'), JSON.stringify({ ...seed('light'), name: 'Maria Moura', streak: { count: 365, best: 365, lastDay, freezes: 0 }, memory }));
  const { app, page } = await open(dir, errors);
  await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; w.setSize(...w.getMinimumSize()); });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/14-janela-minima.png` });
  const fit = await page.evaluate(() => {
    const box = (q) => document.querySelector(q).getBoundingClientRect();
    return { right: innerWidth - box('.avatar').right, gap: box('.nav-side').left - box('.tabs').right };
  });
  assert(fit.right >= 0 && fit.gap >= 4, `barra não cabe: ${JSON.stringify(fit)}`);
  await overflow(page, 'janela mínima');
  await app.close();
  assert.deepEqual(errors, []);
}

async function journey() {
  const errors = [];
  const dir = mkdtempSync(join(tmpdir(), 'dada-e2e-'));
  let { app, page } = await open(dir, errors);
  const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png` });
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
  ({ app, page } = await open(dir, errors));
  await page.getByText('Olá, Teste!').waitFor();
  await shot('07-hoje-depois');

  await nav(page, 'Exercícios');
  await exact(page, 'Treino livre').click();
  for (let i = 0; i < sql.lessons[0].exercises.length; i++) { await answer(page, true); await exact(page, 'Continuar').click(); }
  await page.getByText('Sem nenhum erro!').waitFor();
  await exact(page, 'Continuar').click();

  await app.close();
  assert.equal(saved(dir).reviews, sql.lessons[0].exercises.length);
  assert.deepEqual(errors, []);
}

async function isolation() {
  const { app, page } = await open(mkdtempSync(join(tmpdir(), 'dada-e2e-')), []);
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

const third = Math.ceil(trails.length / 3);
const jobs = { jornada: journey(), isolamento: isolation(), 'janela mínima': narrow(), ferramentas: tools(), 'varredura 1': sweep(trails.slice(0, third), 'light'), 'varredura 2': sweep(trails.slice(third, 2 * third), 'dark'), 'varredura 3': sweep(trails.slice(2 * third), 'light') };
let failed = false;
for (const job of Object.values(jobs)) job.catch(() => {}); // o erro é relatado abaixo, na ordem
for (const [name, job] of Object.entries(jobs)) {
  await job.then((r) => console.log(`ok      ${name}${r ? `: ${r.count} exercícios, tipos ${r.types.join(', ')}` : ''}`), (e) => { failed = true; console.log(`FALHOU  ${name}\n${e.stack}`); });
}
process.exit(failed ? 1 : 0);
