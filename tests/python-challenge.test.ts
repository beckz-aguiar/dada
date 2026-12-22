import { readdirSync, readFileSync } from 'node:fs';
import { loadPyodide, type PyodideAPI } from 'pyodide';
import { beforeAll, describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { z } from 'zod';
import type { Base } from '../src/domain/bases';
import { judge, pythonChallengeSchema, reportSchema, startCode, type PythonChallenge } from '../src/domain/python-challenge';
import { DIR } from '../scripts/python.mjs';

const ids = ['loja', 'streaming', 'hospital'];
const read = (path: string) => readFileSync(path, 'utf8');
const bases = new Map(ids.map((id) => [id, parse(read(`src/content/bases/${id}.yaml`)) as Base]));
const all = new Map(ids.map((id) => [id, z.array(pythonChallengeSchema).parse(parse(read(`src/content/desafios-python/${id}.yaml`)))]));
const csvOf = new Map(ids.map((id) => [id, Object.fromEntries(bases.get(id)!.tables.map((t) => [t.name, read(`src/content/bases/${id}/${t.name}.csv`)]))]));
const challenges = ids.flatMap((id) => all.get(id)!.map((c) => [c.id, id, c] as const));

let py: PyodideAPI;
let engine: ReturnType<PyodideAPI['globals']['get']>;
let live: unknown;
beforeAll(async () => {
  py = await loadPyodide({ indexURL: DIR, packageCacheDir: DIR });
  await py.loadPackage(['pandas'], { messageCallback: () => {} });
  engine = py.globals.get('dict')();
  py.runPython(read('src/python/cell.py'), { globals: engine });
  live = engine.get('scope')();
}, 60_000);

const report = (c: PythonChallenge, base: string, ...cells: string[]) => reportSchema.parse(JSON.parse(engine.get('check')(JSON.stringify({ cells: cells.map((code, i) => [i + 1, code]), solution: c.solution, kind: c.answer, csv: csvOf.get(base) }), live) as string));
const check = (c: PythonChallenge, base: string, ...cells: string[]) => judge(c, report(c, base, ...cells), Object.keys(csvOf.get(base)!).map((t) => `${t}.csv`))?.text ?? null;

/** Desafio inventado, para testar a comparação com valores simples. */
const made = (solution: string, answer: PythonChallenge['answer'], extra: Partial<PythonChallenge> = {}): PythonChallenge => pythonChallengeSchema.parse({ id: 'loja-python-x', title: 'x', level: 1, ask: 'x', tables: ['lojas'], answer, hints: ['x'], solution, why: 'x', ...extra });
const against = (solution: string, answer: PythonChallenge['answer'], extra?: Partial<PythonChallenge>) => (code: string) => check(made(solution, answer, extra), 'loja', code);

describe('comparação de respostas', () => {
  it('número: aceita inteiro, decimal e numpy, com a tolerância pedida', () => {
    const n = against('resposta = 12.346', 'number', { decimals: 2 });
    for (const ok of ['12.346', '12.35', '__import__("numpy").float64(12.346)', '__import__("numpy").array(12.346)']) expect(n(`resposta = ${ok}`), ok).toBeNull();
    expect(n('resposta = 12.3')).toMatch(/12,3 não é o número esperado/);
    expect(n('resposta = 0.12346')).toMatch(/porcentagem/);
    expect(against('resposta = 3', 'number')('resposta = 3.0')).toBeNull();
    expect(against('resposta = 3', 'number')('resposta = 3.01')).toMatch(/não é o número/);
    expect(against('resposta = 0.3', 'number')('resposta = 0.1 + 0.2')).toBeNull();
  });

  it('tipo trocado é apontado, com um caminho', () => {
    const n = against('resposta = 5', 'number');
    expect(n('resposta = "5"')).toBe('`resposta` guarda um texto, e o pedido é um número. Guarde o número, sem transformar em texto.');
    expect(n('resposta = True')).toMatch(/verdadeiro ou falso/);
    expect(n('resposta = None')).toMatch(/ficou sem valor/);
    expect(n('resposta = float("nan")')).toMatch(/ficou sem valor/);
    expect(n('import pandas as pd\nresposta = pd.Series([5])')).toMatch(/uma coluna do pandas.*\.iloc\[0\]/);
    expect(n('resposta = len')).toMatch(/builtin_function/);
    expect(n('resposta = {"a": 5}')).toMatch(/`dict`/);
    expect(against('resposta = [1]', 'list')('import pandas as pd\nresposta = pd.DataFrame({"a": [1]})')).toMatch(/Escolha uma coluna/);
    expect(against('resposta = "a"', 'text')('resposta = 3')).toMatch(/um número, e o pedido é um texto/);
  });

  it('texto', () => {
    const t = against('resposta = "Loja Ponta Negra"', 'text');
    expect(t('resposta = "Loja Ponta Negra"')).toBeNull();
    expect(t('resposta = "loja ponta negra "')).toMatch(/maiúsculas e espaços/);
    expect(t('resposta = "Outra"')).toMatch(/"Outra" não é o texto/);
  });

  it('lista: qualquer sequência serve, e a ordem só conta quando pedida', () => {
    const l = against('resposta = ["a", "b", "c"]', 'list');
    for (const ok of ['["c", "a", "b"]', '("a", "b", "c")', '{"a", "b", "c"}', '__import__("numpy").array(["a", "b", "c"])', '__import__("pandas").Series(["b", "a", "c"])', '__import__("pandas").Index(["b", "a", "c"])', '__import__("pandas").Series(["b", "a", "c", "a"]).unique()']) expect(l(`resposta = ${ok}`), ok).toBeNull();
    expect(l('resposta = ["a", "b"]')).toMatch(/tem 2 itens, e o esperado são 3.*tirando/);
    expect(l('resposta = ["a", "b", "c", "a"]')).toMatch(/repetidos/);
    expect(l('resposta = ["a", "b", "d"]')).toMatch(/1 item não é o esperado/);
    expect(against('resposta = [1, 2]', 'list', { order: true })('resposta = [2, 1]')).toMatch(/fora da ordem/);
    expect(against('resposta = [1, 2]', 'list')('resposta = ["1", "2"]')).toMatch(/o tipo não/);
    expect(against('resposta = []', 'list')('resposta = [1]')).toMatch(/e o esperado são 0/);
  });

  it('tabela: índice, nomes e ordem só contam quando pedidos', () => {
    const base = 'import pandas as pd\nt = pd.DataFrame({"uf": ["SP", "RJ", "PE"], "n": [3, 2, 2]})\n';
    const t = against(`${base}resposta = t`, 'table', { columns: ['uf', 'n'] });
    for (const ok of ['t', 't.iloc[::-1]', 't.set_index("uf")', 't.set_index("uf")["n"]', 't.rename(columns={"n": "x"})', '{"SP": 3, "RJ": 2, "PE": 2}', '[{"uf": "SP", "n": 3}, {"uf": "RJ", "n": 2}, {"uf": "PE", "n": 2}]', '[("PE", 2), ("SP", 3), ("RJ", 2)]', 't.to_dict("list")', 't.astype({"uf": "category", "n": float})', 't.to_numpy()']) expect(t(`${base}resposta = ${ok}`), ok).toBeNull();
    expect(t(`${base}resposta = t[["uf"]]`)).toMatch(/1 coluna, e o pedido são 2/);
    expect(t(`${base}resposta = t.head(2)`)).toMatch(/2 linhas, e o esperado são 3/);
    expect(t(`${base}resposta = t[["n", "uf"]]`)).toMatch(/outra ordem/);
    expect(t(`${base}resposta = t.assign(n=t.n + 1)`)).toMatch(/divergentes em `n`/);
    expect(t(`${base}resposta = t.astype({"n": str})`)).toMatch(/o tipo não/);
    expect(t(`${base}resposta = t.to_dict("records")[0]["n"]`)).toMatch(/um número, e o pedido é uma tabela/);
    const sorted = against(`${base}resposta = t`, 'table', { columns: ['uf', 'n'], order: [2] });
    expect(sorted(`${base}resposta = t.iloc[[0, 2, 1]]`), 'empate em qualquer ordem').toBeNull();
    expect(sorted(`${base}resposta = t.iloc[::-1]`)).toMatch(/fora da ordem/);
  });

  it('datas e vazios são comparados pelo que valem', () => {
    const base = 'import pandas as pd\n';
    const t = against(`${base}resposta = pd.DataFrame({"d": pd.to_datetime(["2025-01-02", None]), "v": [1.5, None]})`, 'table', { columns: ['d', 'v'] });
    expect(t('resposta = [("2025-01-02", 1.5), (None, None)]')).toBeNull();
    expect(t('resposta = [("2025-01-02", 1.5), (None, 0)]')).toMatch(/divergentes/);
    expect(against(`${base}resposta = ["2025-01"]`, 'list')(`${base}resposta = pd.Series(pd.to_datetime(["2025-01-09"])).dt.to_period("M")`)).toBeNull();
  });
});

describe('correção do zero', () => {
  const c = () => all.get('loja')![0]!;
  it('variável que só existe no notebook é explicada', () => {
    engine.get('run')('sumida = 1\nresposta = 2', live, 1);
    expect(check(c(), 'loja', 'x = 1', '\nresposta = sumida')).toMatch(/do zero.*Erro na célula 2, linha 2\.[\s\S]*`sumida` ainda está na memória/);
    expect(check(c(), 'loja', 'x = 1')).toMatch(/`resposta` ainda está na memória/);
    engine.get('run')('del sumida, resposta', live, 1);
    expect(check(c(), 'loja', 'y = sumida')).not.toMatch(/ainda está/);
    expect(check(c(), 'loja', 'x = 1')).toBe('Falta guardar um texto em uma variável chamada `resposta`.');
    expect(check(c(), 'loja', 'resposta = 1 +')).toMatch(/célula 1, linha 1/);
  });

  it('não toca nas variáveis, nos arquivos nem na pasta do notebook, e usa os arquivos originais', () => {
    engine.get('run')('meu = 1\nopen("lojas.csv", "w").write("a")', live, 1);
    const solution = 'import pandas as pd\nresposta = len(pd.read_csv("lojas.csv"))';
    expect(against(solution, 'number')(`${solution}\nmeu = 5\nopen("lojas.csv", "w").write("x")\nopen("novo.txt", "w").write("x")`)).toBeNull();
    const out = JSON.parse(engine.get('run')('import os\nprint(meu, open("lojas.csv").read(), os.path.exists("novo.txt"), os.getcwd())', live, 2) as string) as { parts: { text: string }[] };
    expect(out.parts[0]!.text).toBe('1 a False /home/pyodide\n');
  });
});

/** Outros caminhos certos, com laço ou outra função. */
const OTHER: Record<string, string[]> = {
  'loja-python-produto-mais-caro': ['import csv\nmaior = None\nfor p in csv.DictReader(open("produtos.csv")):\n    if p["ativo"] == "1" and p["categoria"] == "Papelaria" and (maior is None or float(p["preco"]) > float(maior["preco"])):\n        maior = p\nresposta = maior["nome"]'],
  'loja-python-frete-medio': ['import pandas as pd\nresposta = pd.read_csv("pedidos.csv").query("frete > 0").frete.mean()'],
  'loja-python-clientes-por-estado': ['import pandas as pd\nconta = {}\nfor uf in pd.read_csv("clientes.csv")["uf"]:\n    uf = "SP" if uf.upper() == "SÃO PAULO" else uf.upper()\n    conta[uf] = conta.get(uf, 0) + 1\nresposta = conta'],
  'loja-python-produtos-fantasmas': ['import pandas as pd\nresposta = set(pd.read_csv("itens.csv")["produto_id"]) - set(pd.read_csv("produtos.csv")["id"])'],
  'loja-python-receita-por-canal': ['import pandas as pd\np = pd.read_csv("pedidos.csv")\np["mes"] = [d[6:] + "-" + d[3:5] if "/" in d else d[:7] for d in p["data"]]\np = p[(p.status == "concluído") & p.mes.str.startswith("2025")]\nv = pd.read_csv("itens.csv").query("desconto <= 1").merge(p, left_on="pedido_id", right_on="id").merge(pd.read_csv("lojas.csv"), left_on="loja_id", right_on="id")\nv["r"] = v.quantidade * v.preco_unitario * (1 - v.desconto)\nresposta = v.groupby(["mes", "canal"])["r"].sum().unstack()'],
  'streaming-python-ate-o-fim': ['import pandas as pd\ns = pd.read_csv("sessoes.csv")\nresposta = len(s[s.concluiu == 1]) / len(s) * 100'],
  'streaming-python-generos': ['import pandas as pd\nresposta = sorted(set(pd.read_csv("titulos.csv")["genero"].dropna()))'],
  'streaming-python-tempo-tipico': ['import pandas as pd\nfrom statistics import median\nt = pd.read_csv("titulos.csv").set_index("id")\ntempos = {"filme": [], "série": []}\nfor s in pd.read_csv("sessoes.csv").itertuples():\n    if s.minutos <= t.duracao_min[s.titulo_id]:\n        tempos[t.tipo[s.titulo_id]].append(s.minutos)\nresposta = {k: median(v) for k, v in tempos.items()}'],
  'streaming-python-faixas-de-idade': ['import pandas as pd\ndef faixa(n):\n    i = 2025 - int(n[:4])\n    if i <= 29: return "até 29"\n    elif i <= 44: return "30 a 44"\n    elif i <= 59: return "45 a 59"\n    return "60 ou mais"\nresposta = pd.read_csv("assinantes.csv")["nascimento"].apply(faixa).value_counts()'],
  'streaming-python-maratona': ['import pandas as pd\ns = pd.read_csv("sessoes.csv")\ns["dia"] = pd.to_datetime(s.inicio).dt.normalize()\nd = s[["assinante_id", "dia"]].drop_duplicates().sort_values(["assinante_id", "dia"])\nquebra = d.groupby("assinante_id").dia.diff().dt.days.ne(1).cumsum()\nresposta = quebra.value_counts().max()'],
  'hospital-python-internacoes-urgentes': ['import pandas as pd\nn = 0\nfor a in pd.read_csv("atendimentos.csv").itertuples():\n    if a.risco in ("vermelho", "laranja") and a.desfecho == "internação":\n        n += 1\nresposta = n'],
  'hospital-python-leitos-por-andar': ['import pandas as pd\nresposta = pd.read_csv("setores.csv").pivot_table(index="andar", values="leitos", aggfunc="sum")'],
  'hospital-python-hora-de-pico': ['import pandas as pd\nfrom collections import Counter\nresposta = Counter(int(c[11:13]) for c in pd.read_csv("atendimentos.csv")["chegada"]).most_common(1)[0][0]'],
  'hospital-python-espera-por-exame': ['import pandas as pd\ne = pd.read_csv("exames.csv", parse_dates=["pedido_em", "resultado_em"]).dropna(subset=["resultado_em"])\ne["m"] = (e.resultado_em - e.pedido_em) / pd.Timedelta(minutes=1)\nresposta = e.groupby("tipo").m.mean().sort_values(ascending=False)'],
  'hospital-python-lotacao-maxima': ['import pandas as pd\nvistos, fila = set(), []\nfor a in pd.read_csv("atendimentos.csv").sort_values("id").itertuples():\n    if (a.paciente_id, a.chegada) in vistos: continue\n    vistos.add((a.paciente_id, a.chegada))\n    if isinstance(a.saida, str): fila += [(a.chegada, 1), (a.saida, -1)]\nagora = maior = 0\nfor hora, muda in sorted(fila):\n    agora += muda\n    maior = max(maior, agora)\nresposta = maior'],
};
/** Enganos comuns, que não podem passar. */
const WRONG: Record<string, [string, RegExp][]> = {
  'loja-python-produto-mais-caro': [['import pandas as pd\np = pd.read_csv("produtos.csv").query("categoria == \'Papelaria\'")\nresposta = p.loc[p.preco.idxmax(), "nome"]', /não é o texto esperado/], ['import pandas as pd\np = pd.read_csv("produtos.csv").query("categoria == \'Papelaria\' and ativo == 1")\nresposta = p.preco.max()', /um número, e o pedido é um texto/]],
  'loja-python-frete-medio': [['import pandas as pd\nresposta = pd.read_csv("pedidos.csv").frete.mean()', /não é o número/]],
  'loja-python-clientes-por-estado': [['import pandas as pd\nresposta = pd.read_csv("clientes.csv").uf.value_counts()', /linhas, e o esperado/], ['import pandas as pd\nresposta = pd.read_csv("clientes.csv").uf.str.upper().value_counts()', /linhas, e o esperado/]],
  'loja-python-produtos-fantasmas': [['import pandas as pd\ni = pd.read_csv("itens.csv")\nresposta = i[~i.produto_id.isin(pd.read_csv("produtos.csv").id)].produto_id.tolist()', /repetidos/]],
  'loja-python-receita-por-canal': [['import pandas as pd\np = pd.read_csv("pedidos.csv")\np = p[(p.status == "concluído") & p.data.str.startswith("2025")]\nv = pd.read_csv("itens.csv").query("desconto <= 1").merge(p, left_on="pedido_id", right_on="id").merge(pd.read_csv("lojas.csv"), left_on="loja_id", right_on="id")\nv["mes"] = v.data.str[:7]\nv["r"] = v.quantidade * v.preco_unitario * (1 - v.desconto)\nresposta = v.pivot_table(index="mes", columns="canal", values="r", aggfunc="sum")', /divergentes/]],
  'streaming-python-ate-o-fim': [['import pandas as pd\nresposta = pd.read_csv("sessoes.csv").concluiu.mean()', /porcentagem/]],
  'streaming-python-generos': [['import pandas as pd\nresposta = pd.read_csv("titulos.csv").genero.unique()', /itens, e o esperado/]],
  'streaming-python-tempo-tipico': [['import pandas as pd\ns = pd.read_csv("sessoes.csv").merge(pd.read_csv("titulos.csv"), left_on="titulo_id", right_on="id")\nresposta = s[s.minutos <= s.duracao_min].groupby("tipo").minutos.mean()', /divergentes/]],
  'streaming-python-faixas-de-idade': [['import pandas as pd\ni = 2025 - pd.read_csv("assinantes.csv").nascimento.str[:4].astype(int)\nresposta = pd.cut(i, [0, 29, 44, 59, 200], right=False, labels=["até 29", "30 a 44", "45 a 59", "60 ou mais"]).value_counts()', /divergentes/]],
  'streaming-python-maratona': [['import pandas as pd\ns = pd.read_csv("sessoes.csv")\nresposta = s.groupby("assinante_id").inicio.apply(lambda x: x.str[:10].nunique()).max()', /não é o número/]],
  'hospital-python-internacoes-urgentes': [['import pandas as pd\na = pd.read_csv("atendimentos.csv")\nresposta = a[a.risco.isin(["vermelho", "laranja"])]', /uma tabela, e o pedido é um número/]],
  'hospital-python-leitos-por-andar': [['import pandas as pd\nresposta = pd.read_csv("setores.csv")[["andar", "leitos"]]', /linhas, e o esperado/]],
  'hospital-python-hora-de-pico': [['import pandas as pd\nresposta = pd.to_datetime(pd.read_csv("atendimentos.csv").chegada).dt.hour.value_counts().max()', /não é o número/]],
  'hospital-python-espera-por-exame': [['import pandas as pd\ne = pd.read_csv("exames.csv", parse_dates=["pedido_em", "resultado_em"])\ne["m"] = (e.resultado_em - e.pedido_em).dt.total_seconds() / 60\nresposta = e.groupby("tipo").m.mean()', /fora da ordem/]],
  'hospital-python-lotacao-maxima': [['import pandas as pd\na = pd.read_csv("atendimentos.csv").dropna(subset=["saida"])\ne = pd.concat([pd.DataFrame({"h": a.chegada, "m": 1}), pd.DataFrame({"h": a.saida, "m": -1})]).sort_values(["h", "m"])\nresposta = e.m.cumsum().max()', /não é o número/]],
};

describe('desafios de Python', () => {
  it('são quinze, cinco por base, em três níveis, com ids únicos', () => {
    expect(readdirSync('src/content/desafios-python').sort()).toEqual(ids.map((id) => `${id}.yaml`).sort());
    for (const id of ids) {
      expect(all.get(id)!.map((c) => c.level)).toEqual([1, 1, 2, 2, 3]);
      const tables = bases.get(id)!.tables.map((t) => t.name);
      for (const c of all.get(id)!) { expect(c.id.startsWith(`${id}-python-`)).toBe(true); for (const t of c.tables) expect(tables).toContain(t); }
    }
    expect(new Set(challenges.map(([id]) => id)).size).toBe(15);
  });

  it.each(challenges)('%s', (id, base, c) => {
    const r = report(c, base, c.solution);
    expect(judge(c, r, [])).toBeNull();
    if (r.expected.kind === 'table') { expect(r.expected.total).toBeGreaterThan(1); expect(r.expected.columns.slice(-c.columns!.length)).toEqual(c.columns); }
    // O ponto de partida roda e ainda não responde
    expect(check(c, base, ...startCode(c))).toMatch(/^Falta guardar/);
    for (const other of OTHER[id]!) expect(check(c, base, other), other).toBeNull();
    for (const [wrong, says] of WRONG[id]!) expect(check(c, base, wrong), wrong).toMatch(says);
  });
});
