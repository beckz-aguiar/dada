import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { baseSchema, createTable, parseCsv, readTable, type Cell, type ColumnType } from '../src/domain/bases';
import { hasIcon } from '../src/ui/Icon';

const dir = 'src/content/bases';
const lf = (path: string) => readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
const files = readdirSync(dir).filter((f) => f.endsWith('.yaml'));

const isDate = (v: string) => !Number.isNaN(Date.parse(`${v}T00:00Z`)) && new Date(`${v}T00:00Z`).toISOString().slice(0, 10) === v;
const FITS: Record<ColumnType, (v: Cell) => boolean> = {
  integer: (v) => Number.isInteger(v),
  decimal: (v) => Number.isFinite(v),
  text: (v) => typeof v === 'string' && v.trim() === v,
  date: (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v)) && isDate(String(v)),
  datetime: (v) => /^\d{4}-\d{2}-\d{2} ([01]\d|2[0-3]):[0-5]\d$/.test(String(v)) && isDate(String(v).slice(0, 10)),
};

describe('leitura de CSV', () => {
  it('entende aspas, vírgula, vazio e quebra do Windows', () => {
    expect(parseCsv('a,b\r\n"x, ""y""",\r\n1,2').rows).toEqual([['x, "y"', null], ['1', '2']]);
  });
  it('recusa colunas fora do dicionário', () => {
    const table = { name: 't', row: 'x', columns: [{ name: 'a', type: 'integer' as const, text: 'x' }, { name: 'b', type: 'text' as const, text: 'x' }] };
    expect(readTable(table, 'a,b\n1,2\n')).toEqual([[1, '2']]);
    expect(() => readTable(table, 'a,c\n1,2\n')).toThrow('t');
  });
});

it('o gerador produz sempre os mesmos arquivos', () => {
  const out = mkdtempSync(join(tmpdir(), 'dada-bases-'));
  try {
    execFileSync(process.execPath, ['scripts/bases.mjs', out]);
    for (const f of files) {
      const id = f.replace('.yaml', '');
      const names = readdirSync(join(dir, id));
      expect(readdirSync(join(out, id))).toEqual(names);
      for (const n of names) expect(lf(join(out, id, n)) === lf(join(dir, id, n)), `${id}/${n}: rode npm run bases`).toBe(true);
    }
  } finally {
    rmSync(out, { recursive: true });
  }
});

/** Cada consulta procura um defeito que não está na lista de problemas, e não pode achar nada. */
const SOUND: Record<string, Record<string, string>> = {
  loja: {
    'compra antes do cadastro': "SELECT 1 FROM pedidos p JOIN clientes c ON c.id = p.cliente_id WHERE p.data NOT LIKE '%/%' AND p.data < c.cadastro",
    'pedido sem item': 'SELECT 1 FROM pedidos WHERE id NOT IN (SELECT pedido_id FROM itens)',
    'compras do mês diferentes dos pedidos': "SELECT 1 FROM visitas v WHERE v.compras > v.visitas OR v.compras <> (SELECT count(*) FROM pedidos p WHERE p.loja_id = v.loja_id AND (CASE WHEN p.data LIKE '%/%' THEN substr(p.data, 7, 4) || '-' || substr(p.data, 4, 2) ELSE substr(p.data, 1, 7) END) = substr(v.mes, 1, 7))",
    'número sem sentido': 'SELECT 1 FROM itens WHERE quantidade < 1 OR preco_unitario <= 0 OR desconto < 0 UNION ALL SELECT 1 FROM produtos WHERE custo >= preco UNION ALL SELECT 1 FROM pedidos WHERE frete < 0',
  },
  streaming: {
    'sessão fora da assinatura': 'SELECT 1 FROM sessoes s JOIN assinantes a ON a.id = s.assinante_id WHERE a.fim IS NULL AND substr(s.inicio, 1, 10) < a.inicio OR a.fim > a.inicio AND substr(s.inicio, 1, 10) NOT BETWEEN a.inicio AND a.fim',
    'título visto antes de lançar': 'SELECT 1 FROM sessoes s JOIN titulos t ON t.id = s.titulo_id WHERE substr(s.inicio, 1, 4) < t.ano',
    'avaliação repetida ou sem sessão': 'SELECT 1 FROM avaliacoes GROUP BY assinante_id, titulo_id HAVING count(*) > 1 UNION ALL SELECT 1 FROM avaliacoes v WHERE NOT EXISTS (SELECT 1 FROM sessoes s WHERE s.assinante_id = v.assinante_id AND s.titulo_id = v.titulo_id)',
    'conclusão que não bate com os minutos': 'SELECT 1 FROM sessoes s JOIN titulos t ON t.id = s.titulo_id WHERE s.minutos <= t.duracao_min AND s.concluiu <> (s.minutos = t.duracao_min)',
  },
  hospital: {
    'saída antes do início': 'SELECT 1 FROM atendimentos WHERE saida <= inicio OR saida <= chegada',
    'desistência com atendimento, ou o contrário': "SELECT 1 FROM atendimentos WHERE (desfecho = 'desistência') <> (inicio IS NULL) OR (inicio IS NULL) <> (profissional_id IS NULL)",
    'exame fora do atendimento': 'SELECT 1 FROM exames e JOIN atendimentos a ON a.id = e.atendimento_id WHERE e.pedido_em < a.inicio OR e.pedido_em > a.saida OR e.resultado_em < e.pedido_em',
    'profissional de outro setor': 'SELECT 1 FROM atendimentos a JOIN profissionais p ON p.id = a.profissional_id WHERE p.setor_id <> a.setor_id',
    'nascimento depois da chegada': 'SELECT 1 FROM atendimentos a JOIN pacientes p ON p.id = a.paciente_id WHERE p.nascimento > a.chegada',
  },
};

describe.each(files)('base %s', (f) => {
  const parsed = baseSchema.safeParse(parse(readFileSync(join(dir, f), 'utf8')));
  it('segue o esquema', () => {
    expect(parsed.error?.issues ?? []).toEqual([]);
    expect(parsed.data!.id).toBe(f.replace('.yaml', ''));
    expect(hasIcon(parsed.data!.icon)).toBe(true);
  });
  if (!parsed.success) return;
  const base = parsed.data;
  const csv = new Map(base.tables.map((t) => [t.name, lf(join(dir, base.id, `${t.name}.csv`))]));
  const rows = new Map(base.tables.map((t) => [t.name, readTable(t, csv.get(t.name)!)]));
  const values = (table: string, column: string) => {
    const i = base.tables.find((t) => t.name === table)!.columns.findIndex((c) => c.name === column);
    return rows.get(table)!.map((r) => r[i]!);
  };
  /** Linhas com defeito declarado naquela coluna. */
  const declared = (table: string, column: string) => base.issues.filter((x) => x.table === table && x.column === column).reduce((n, x) => n + x.rows, 0);

  const db = new DatabaseSync(':memory:');
  beforeAll(() => {
    db.exec('BEGIN');
    for (const t of base.tables) {
      db.exec(createTable(t));
      const insert = db.prepare(`INSERT INTO ${t.name} VALUES (${t.columns.map(() => '?').join()})`);
      for (const r of rows.get(t.name)!) insert.run(...r);
    }
    db.exec('COMMIT');
  });
  afterAll(() => db.close());

  it('tem um CSV por tabela e respeita o tamanho combinado', () => {
    expect(readdirSync(join(dir, base.id)).sort()).toEqual(base.tables.map((t) => `${t.name}.csv`).sort());
    expect([...rows.values()].reduce((n, r) => n + r.length, 0)).toBeLessThanOrEqual(10_000);
    expect([...csv.values()].reduce((n, t) => n + Buffer.byteLength(t), 0)).toBeLessThanOrEqual(1_000_000);
  });

  it('só tem valor fora do tipo onde há problema declarado', () => {
    for (const t of base.tables) for (const c of t.columns) {
      const all = values(t.name, c.name);
      const wrong = all.filter((v) => v !== null && !FITS[c.type](v)).length;
      expect(wrong, `${t.name}.${c.name}`).toBeLessThanOrEqual(declared(t.name, c.name));
      if (!c.empty) expect(all.filter((v) => v === null).length, `${t.name}.${c.name} vazio`).toBe(0);
      else expect(all.includes(null as never), `${t.name}.${c.name} nunca fica vazio`).toBe(true);
    }
  });

  it('tem chaves únicas e ligações que só quebram onde está declarado', () => {
    for (const t of base.tables) for (const c of t.columns) {
      const all = values(t.name, c.name);
      if (c.key) expect(new Set(all).size, `${t.name}.${c.name}`).toBe(all.length);
      if (!c.ref) continue;
      const target = new Set(values(...(c.ref.split('.') as [string, string])));
      expect(all.filter((v) => v !== null && !target.has(v)).length, `${t.name}.${c.name}`).toBe(declared(t.name, c.name));
    }
  });

  it.each(base.issues.map((x) => [x.title, x] as const))('problema: %s', (_, issue) => {
    const table = base.tables.find((t) => t.name === issue.table)!;
    if (issue.column) expect(table.columns.map((c) => c.name)).toContain(issue.column);
    expect(db.prepare(issue.sql).all()).toHaveLength(issue.rows);
  });

  it.each(Object.entries(SOUND[base.id]!))('não tem defeito fora da lista: %s', (_, sql) => {
    expect(db.prepare(sql).all()).toHaveLength(0);
  });

  it.each(base.subjects.map((x) => [x.title, x] as const))('assunto para gráficos: %s', (_, subject) => {
    const found = db.prepare(subject.sql).all() as Record<string, Cell>[];
    expect(found.length).toBeGreaterThan(100);
    expect(Object.keys(found[0]!)).toEqual(subject.fields.map((x) => x.name));
    for (const { name, kind } of subject.fields) {
      const all = found.map((r) => r[name]!);
      if (kind === 'date') expect(all.every((v) => FITS.date(v)), name).toBe(true);
      if (kind === 'dimension' || kind === 'id') expect(all.every((v) => v !== null), name).toBe(true);
      if (kind === 'number') expect(all.every((v) => v === null || (typeof v === 'number' && v > -1000)), name).toBe(true);
    }
  });

  it('não traz e-mail, telefone nem documento', () => {
    const all = [...csv.values()].join('\n');
    expect(all).not.toMatch(/@|\(\d{2}\)|\b9?\d{4}-\d{4}\b|\d{3}\.\d{3}\.\d{3}-\d{2}|\d{2}\.\d{3}\.\d{3}\/|\b\d{11}\b|\b\d{14}\b/);
  });
});
