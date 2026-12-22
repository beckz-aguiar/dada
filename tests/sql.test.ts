import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { z } from 'zod';
import { createTable, readTable, type Base, type Cell } from '../src/domain/bases';
import { difference, explainError, sqlChallengeSchema, type SqlChallenge, type SqlResult } from '../src/domain/sql';
import { prepare, runSql } from '../src/sql/engine';

const ids = ['loja', 'streaming', 'hospital'];
const bases = new Map(ids.map((id) => [id, parse(readFileSync(`src/content/bases/${id}.yaml`, 'utf8')) as Base]));
const csvOf = (b: Base) => Object.fromEntries(b.tables.map((t) => [t.name, readFileSync(`src/content/bases/${b.id}/${t.name}.csv`, 'utf8')]));
const challenges = new Map(ids.map((id) => [id, z.array(sqlChallengeSchema).parse(parse(readFileSync(`src/content/desafios-sql/${id}.yaml`, 'utf8')))]));
const all = [...challenges].flatMap(([base, list]) => list.map((c) => [c.id, base, c] as const));

let SQL: SqlJsStatic;
const labs = new Map<string, ReturnType<typeof prepare>>();
beforeAll(async () => {
  // As mesmas opções do worker.
  SQL = await initSqlJs({ useOldExtensionFunctions: false } as Parameters<typeof initSqlJs>[0]);
  for (const [id, b] of bases) labs.set(id, prepare(SQL, b, csvOf(b)));
});

const r = (columns: string[], rows: Cell[][], total = rows.length): SqlResult => ({ columns, rows, total });

describe('comparação de resultados', () => {
  const want = r(['loja', 'total'], [['A', 1], ['B', 2], ['B', 2], [null, 3.5]]);
  it('ignora a ordem das linhas e o nome das colunas', () => {
    expect(difference(want, r(['x', 'y'], [[null, 3.5], ['B', 2], ['A', 1], ['B', 2]]))).toBeNull();
  });
  it('conta repetição', () => {
    expect(difference(want, r(['x', 'y'], [['A', 1], ['A', 1], ['B', 2], [null, 3.5]]))).toContain('divergentes');
    expect(difference(r(['a', 'b'], [['A', 1], ['B', 2]]), r(['a', 'b'], [['A', 2], ['B', 1]]))).toContain('não estão combinados');
    expect(difference(r(['a'], [['A'], ['B']]), r(['a'], [['A'], ['B'], ['B']]))).toContain('repetidas');
  });
  it('separa nulo de zero, de texto vazio e do texto NULL', () => {
    for (const v of [0, '', 'NULL']) expect(difference(r(['a'], [[null]]), r(['a'], [[v]]))).toContain('divergentes');
    expect(difference(r(['a'], [[null]]), r(['a'], [[null]]))).toBeNull();
  });
  it('tolera ruído de conta e, quando há casas pedidas, a falta de arredondamento', () => {
    expect(difference(r(['a'], [[0.3]]), r(['a'], [[0.1 + 0.2]]))).toBeNull();
    expect(difference(r(['a'], [[18.09]]), r(['a'], [[18.0921]]), { decimals: 2 })).toBeNull();
    expect(difference(r(['a'], [[18.09]]), r(['a'], [[18.0921]]))).toContain('`a`');
    expect(difference(r(['a'], [[18.09]]), r(['a'], [[18.1]]), { decimals: 2 })).toContain('`a`');
  });
  it('aceita número escrito como texto, como o ano que vem de strftime', () => {
    expect(difference(r(['a'], [[2024]]), r(['a'], [['2024']]))).toBeNull();
    expect(difference(r(['a'], [['2024-01']]), r(['a'], [[2024]]))).not.toBeNull();
  });
  it('só cobra ordem quando pedida, e aceita empate em qualquer ordem', () => {
    const ranked = r(['n', 'v'], [['A', 9], ['B', 5], ['C', 5]]);
    expect(difference(ranked, r(['n', 'v'], [['A', 9], ['C', 5], ['B', 5]]), { order: [2] })).toBeNull();
    expect(difference(ranked, r(['n', 'v'], [['B', 5], ['A', 9], ['C', 5]]), { order: [2] })).toContain('ordem pedida');
  });
  it('aponta colunas e linhas a mais ou a menos', () => {
    expect(difference(want, r(['a'], [['A']]))).toContain('Falta 1');
    expect(difference(r(['a'], [['A']]), r(['a', 'b', 'c'], [['A', 1, 1]]))).toContain('Há 2 a mais');
    expect(difference(want, r(['a', 'b'], [['A', 1]]))).toMatch(/tem 1 linha, .* são 4/);
    expect(difference(want, r(['a', 'b'], [], 0))).toContain('0 linhas');
    expect(difference(want, r(['a', 'b'], [['A', 1]], 90_000))).toContain('90.000');
  });
  it('reconhece colunas trocadas de lugar', () => {
    expect(difference(r(['a', 'b'], [['A', 1], ['B', 2]]), r(['b', 'a'], [[1, 'A'], [2, 'B']]))).toContain('outra ordem');
  });
});

describe('mensagens de erro', () => {
  const tables = bases.get('loja')!.tables;
  /** Provoca o erro no motor de verdade, para que a mensagem acompanhe a versão dele. */
  const explain = (sql: string) => {
    const db = labs.get('loja')!.open();
    try { runSql(db, sql); } catch (e) { return explainError((e as Error).message, sql, tables); } finally { db.close(); }
    throw new Error(`não deu erro: ${sql}`);
  };
  it.each([
    ['SELECT nme FROM clientes', '`nome`'],
    ['SELECT p.nome FROM pedidos p', '`lojas`, `produtos` e `clientes`'],
    ['SELECT zzzzzz FROM pedidos', 'dicionário'],
    ['UPDATE pedidos SET zzzzzz = 1', '`zzzzzz`'],
    ['INSERT INTO lojas (zzzzzz) VALUES (1)', '`zzzzzz`'],
    ['SELECT * FROM cliente', '`clientes`'],
    ['SELECT * FROM faturas', 'As tabelas são'],
    ['SELECT id FROM pedidos JOIN itens ON itens.pedido_id = pedidos.id', 'Mais de uma tabela'],
    ['SELEC nome FROM lojas', '`SELECT`'],
    ['SELECT nome, FROM lojas', 'vírgula sobrando antes de `FROM`'],
    ["SELECT CASE WHEN id = 1 THEN 'a' FROM lojas", '`END`'],
    ['SELECT nome FROM lojas WHERE', 'terminou antes'],
    ["SELECT nome FROM lojas WHERE uf = 'SP", 'aspas'],
    ['SELECT nome FROM lojas WHERE count(*) > 1', '`HAVING`'],
    ['SELECT nome FROM lojas HAVING id > 1', '`GROUP BY`'],
    ['SELECT nome FROM lojas WHERE row_number() OVER () = 1', 'CTE'],
    ['SELECT 1 UNION SELECT 1, 2', 'mesma quantidade'],
    ['SELECT (SELECT id, nome FROM lojas)', '2 colunas'],
    ['SELECT *', '`FROM tabela`'],
    ['SELECT nome FROM lojas ORDER BY 3', '`ORDER BY`'],
    ['SELECT substr() FROM lojas', '`SUBSTR`'],
    ["INSERT INTO lojas SELECT * FROM lojas", 'identificador'],
    ['INSERT INTO lojas VALUES (1)', '7 colunas'],
    ['CREATE TABLE lojas (a)', 'restaure'],
  ])('%s', (sql, hint) => expect(explain(sql)).toContain(hint));

  it.each([
    ["SELECT DATE_TRUNC('month', data) FROM pedidos", "strftime('%Y-%m', coluna)"],
    ['SELECT YEAR(data) FROM pedidos', "strftime('%Y', coluna)"],
    ['SELECT EXTRACT(YEAR FROM data) FROM pedidos', 'strftime'],
    ['SELECT DATEDIFF(day, data, data) FROM pedidos', 'julianday'],
    ['SELECT TOP 5 * FROM pedidos', '`LIMIT 10`'],
    ["SELECT * FROM lojas WHERE nome ILIKE '%b%'", '`LIKE`'],
    ['SELECT id::text FROM lojas', 'CAST'],
    ["SELECT * FROM pedidos WHERE data > DATE '2025-01-01'", 'Escreva só o texto'],
    ["SELECT data + INTERVAL '1 day' FROM pedidos", '+7 days'],
    ['SELECT id FROM lojas QUALIFY row_number() OVER () = 1', 'CTE'],
    ['SELECT DISTINCT ON (uf) uf FROM lojas', 'ROW_NUMBER'],
    ['SHOW TABLES', 'dicionário'],
    ['TRUNCATE TABLE lojas', 'DELETE FROM'],
    ['SELECT LEFT(nome, 2) FROM lojas', 'substr'],
    ['SELECT ISNULL(uf, 1) FROM lojas', 'coalesce'],
    ['SELECT MEDIAN(preco) FROM produtos', 'mediana'],
  ])('outro banco: %s', (sql, hint) => expect(explain(sql)).toContain(hint));

  it('não confunde o texto de um dado com um comando', () => {
    expect(explain("SELECT nome FROM lojas WHERE nome = 'top::ilike' AND")).toContain('terminou antes');
    expect(explain("SELECT nome,, id FROM lojas -- select top 10")).toContain('erro de escrita');
  });
});

describe('motor', () => {
  it('limita as linhas trazidas e informa o total', () => {
    const out = runSql(labs.get('loja')!.open(), 'SELECT * FROM itens');
    expect([out.result!.rows.length, out.result!.total]).toEqual([500, 4964]);
  });
  it('mostra o último resultado e conta as linhas alteradas', () => {
    const db = labs.get('loja')!.open();
    const out = runSql(db, 'SELECT 1; UPDATE lojas SET uf = NULL; SELECT count(uf) FROM lojas; -- fim');
    expect([out.result!.rows, out.commands, out.changed]).toEqual([[[0]], 3, 8]);
    expect(runSql(db, 'SELECT 1').changed).toBe(0);
    expect(runSql(db, ' -- nada').commands).toBe(0);
  });
  it('corrige em cópias novas, sem herdar nem deixar alteração', () => {
    const lab = labs.get('loja')!;
    const c = challenges.get('loja')!.find((x) => x.id === 'loja-pedidos-por-status')!;
    expect(lab.check(c, `DELETE FROM pedidos; ${c.solution}`).difference).toContain('0 linhas');
    expect(lab.check(c, c.solution).difference).toBeNull();
    expect(lab.check(c, 'DELETE FROM pedidos').difference).toContain('SELECT');
  });
});

describe('desafios de SQL', () => {
  it('são trinta, dez por base, em três níveis, com ids únicos', () => {
    expect(readdirSync('src/content/desafios-sql').sort()).toEqual(ids.map((id) => `${id}.yaml`).sort());
    for (const [id, list] of challenges) {
      expect(list).toHaveLength(10);
      expect([...new Set(list.map((c) => c.level))]).toEqual([1, 2, 3]);
      expect(list.map((c) => c.level)).toEqual(list.map((c) => c.level).sort());
      expect(list.every((c) => c.id.startsWith(`${id}-`))).toBe(true);
    }
    expect(new Set(all.map(([id]) => id)).size).toBe(30);
  });

  it.each(all)('%s: a solução passa na própria correção', (_, base, c) => {
    const out = labs.get(base)!.check(c, c.solution);
    expect(out.difference).toBeNull();
    expect(out.result!.columns).toEqual(c.columns);
    expect(out.result!.total).toBeGreaterThan(0);
    expect(out.result!.total).toBeLessThanOrEqual(500);
    for (const i of c.order ?? []) expect(i).toBeLessThanOrEqual(c.columns.length);
    // Pedir ordem no enunciado e cobrar ordem na correção andam juntos.
    expect(/em ordem|ordem de|nessa ordem|do mais|da mais|da maior|do maior/i.test(c.ask), 'ordem no enunciado').toBe(Boolean(c.order));
    if (c.decimals !== undefined) expect(c.ask).toMatch(/casas? decima/);
  });

  it.each(all)('%s: o resultado é o mesmo em outra versão do SQLite', (_, base, c) => {
    const b = bases.get(base)!;
    const db = new DatabaseSync(':memory:');
    db.exec('BEGIN');
    for (const t of b.tables) {
      db.exec(createTable(t));
      const insert = db.prepare(`INSERT INTO ${t.name} VALUES (${t.columns.map(() => '?').join()})`);
      for (const row of readTable(t, csvOf(b)[t.name]!)) insert.run(...row);
    }
    db.exec('COMMIT');
    const rows = (db.prepare(c.solution).all() as Record<string, Cell>[]).map((x) => Object.values(x));
    db.close();
    expect(labs.get(base)!.check(c, c.solution).result!.rows).toEqual(rows);
  });

  /** Outros caminhos corretos, que precisam ser aceitos. */
  const OTHER: Record<string, string> = {
    'loja-receita-por-loja': "SELECT nome, (SELECT SUM(quantidade * preco_unitario * (1 - desconto)) FROM itens WHERE desconto <= 1 AND pedido_id IN (SELECT id FROM pedidos p WHERE p.loja_id = l.id AND status = 'concluído')) r FROM lojas l ORDER BY r DESC",
    'loja-clientes-sem-pedido': "SELECT origem, count(*) FROM clientes c WHERE cadastro LIKE '2025%' AND NOT EXISTS (SELECT 1 FROM pedidos WHERE cliente_id = c.id) GROUP BY 1 ORDER BY 2",
    'loja-pedidos-por-mes': "SELECT m, count(*) FROM (SELECT substr(data, 1, 7) m FROM pedidos WHERE data LIKE '2025-%' UNION ALL SELECT substr(data, 7) || '-' || substr(data, 4, 2) FROM pedidos WHERE data LIKE '%/2025') GROUP BY m ORDER BY m",
    'loja-campeao-da-categoria': 'WITH v AS (SELECT categoria, nome, sum(quantidade) u FROM itens JOIN produtos p ON p.id = produto_id GROUP BY p.id) SELECT * FROM v WHERE u = (SELECT max(u) FROM v x WHERE x.categoria = v.categoria)',
    'streaming-assinantes-ativos': 'SELECT count(*) - count(fim) FROM assinantes',
    'streaming-sessoes-sem-repeticao': "SELECT tipo, count(DISTINCT assinante_id || '/' || titulo_id || '/' || inicio) FROM sessoes s JOIN titulos t ON t.id = s.titulo_id GROUP BY tipo",
    'streaming-audiencia-por-aparelho': "SELECT replace(replace(dispositivo, 'Smart TV', 'TV'), 'tv', 'TV'), count(*) FROM sessoes GROUP BY 1",
    'hospital-espera-por-risco': 'SELECT risco, avg((unixepoch(inicio) - unixepoch(chegada)) / 60.0) FROM atendimentos WHERE inicio IS NOT NULL AND inicio >= chegada GROUP BY 1',
    'hospital-dia-da-semana': "SELECT CAST(strftime('%w', chegada) AS INTEGER), count(*) FROM atendimentos GROUP BY 1 ORDER BY 1",
    'hospital-atendimentos-unicos': 'SELECT nome, count(*) FROM atendimentos a JOIN setores s ON s.id = setor_id WHERE a.id IN (SELECT min(id) FROM atendimentos GROUP BY paciente_id, chegada) GROUP BY nome',
    'hospital-retorno-em-sete-dias': 'WITH i AS (SELECT DISTINCT paciente_id p, chegada c FROM atendimentos) SELECT count(*) FROM i WHERE EXISTS (SELECT 1 FROM i j WHERE j.p = i.p AND j.c < i.c AND julianday(i.c) - julianday(j.c) <= 7)',
  };
  /** Enganos típicos, citados nas dicas e explicações, que precisam ser recusados. */
  const WRONG: Record<string, string> = {
    'loja-pedidos-sem-cliente': 'SELECT count(*) FROM pedidos WHERE cliente_id = NULL',
    'loja-receita-por-loja': "SELECT l.nome, sum(quantidade * preco_unitario * (1 - desconto)) FROM itens i JOIN pedidos p ON p.id = pedido_id JOIN lojas l ON l.id = loja_id WHERE status = 'concluído' GROUP BY 1 ORDER BY 2 DESC",
    'loja-clientes-sem-pedido': "SELECT origem, count(*) FROM clientes WHERE cadastro LIKE '2025%' AND id NOT IN (SELECT cliente_id FROM pedidos) GROUP BY 1",
    'loja-conversao-por-canal': 'SELECT canal, avg(100.0 * compras / visitas) FROM visitas JOIN lojas ON id = loja_id GROUP BY 1',
    'loja-pedidos-por-mes': "SELECT substr(data, 1, 7), count(*) FROM pedidos WHERE data LIKE '2025-%' GROUP BY 1 ORDER BY 1",
    'streaming-originais-recentes': 'SELECT nome, ano FROM titulos WHERE original = 1 AND ano > 2022',
    'streaming-audiencia-por-aparelho': "SELECT CASE WHEN dispositivo IN ('tv', 'Smart TV') THEN 'TV' ELSE dispositivo END AS dispositivo, count(*) FROM sessoes GROUP BY dispositivo",
    'streaming-nota-por-genero': 'SELECT genero, avg(nota) FROM avaliacoes JOIN titulos t ON t.id = titulo_id WHERE genero IS NOT NULL GROUP BY 1 ORDER BY 2 DESC',
    'streaming-sessoes-sem-repeticao': 'SELECT tipo, count(DISTINCT s.id) FROM sessoes s JOIN titulos t ON t.id = titulo_id GROUP BY 1',
    'streaming-retencao': "SELECT nome, avg(julianday(fim) - julianday(inicio) >= 180) * 100 FROM assinantes a JOIN planos p ON p.id = plano_id WHERE inicio BETWEEN '2024-01-01' AND '2024-06-30' AND fim >= inicio GROUP BY 1",
    'hospital-espera-por-risco': 'SELECT risco, avg((julianday(inicio) - julianday(chegada)) * 1440) FROM atendimentos GROUP BY 1',
    'hospital-desistencia-por-setor': "SELECT nome, 100 * sum(desfecho = 'desistência') / count(*) FROM atendimentos JOIN setores s ON s.id = setor_id GROUP BY 1 ORDER BY 2 DESC",
    'hospital-retorno-em-sete-dias': 'SELECT count(*) FROM (SELECT julianday(chegada) - julianday(lag(chegada) OVER (PARTITION BY paciente_id ORDER BY chegada)) d FROM atendimentos) WHERE d <= 7',
    'hospital-mediana-da-espera': 'SELECT risco, avg((julianday(inicio) - julianday(chegada)) * 1440) FROM atendimentos WHERE inicio >= chegada GROUP BY 1',
  };
  const pick = (id: string) => all.find(([x]) => x === id)! as readonly [string, string, SqlChallenge];
  it.each(Object.entries(OTHER))('%s: aceita outro caminho', (id, sql) => {
    const [, base, c] = pick(id);
    expect(labs.get(base)!.check(c, sql).difference).toBeNull();
  });
  it.each(Object.entries(WRONG))('%s: recusa o engano típico', (id, sql) => {
    const [, base, c] = pick(id);
    expect(labs.get(base)!.check(c, sql).difference).toEqual(expect.any(String));
  });
});
