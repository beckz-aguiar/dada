import { readFileSync } from 'node:fs';
import { loadPyodide, type PyodideAPI } from 'pyodide';
import { beforeAll, describe, expect, it } from 'vitest';
import { cellResultSchema, explainPython, figureText, tableSummary, type CellFigure, type CellResult, type CellTable } from '../src/domain/python';
import { DIR } from '../scripts/python.mjs';

const files = ['pedidos.csv', 'produtos.csv'];
let py: PyodideAPI;
let run: (code: string) => CellResult;
/** Ambiente novo, com as tabelas da Loja. */
function fresh() {
  const engine = py.globals.get('dict')();
  py.runPython(readFileSync(new URL('../src/python/cell.py', import.meta.url), 'utf8'), { globals: engine });
  engine.get('drawing')();
  const scope = engine.get('scope')();
  let n = 0;
  run = (code) => cellResultSchema.parse(JSON.parse(engine.get('run')(code, scope, ++n) as string));
  run('import pandas as pd\npedidos = pd.read_csv("pedidos.csv")');
}
beforeAll(async () => {
  py = await loadPyodide({ indexURL: DIR, packageCacheDir: DIR });
  await py.loadPackage(['pandas', 'matplotlib'], { messageCallback: () => {} });
  for (const f of files) py.FS.writeFile(f, readFileSync(new URL(`../src/content/bases/loja/${f}`, import.meta.url), 'utf8'));
  fresh();
}, 60_000);

const text = (r: CellResult) => r.parts.map((p) => (p.kind === 'text' ? p.text : `[${p.kind}]`)).join('');
const table = (r: CellResult) => r.parts.find((p): p is CellTable => p.kind === 'table')!;
const figure = (r: CellResult) => r.parts.find((p): p is CellFigure => p.kind === 'figure')!;

describe('resultado da célula', () => {
  it('mostra o que foi impresso e o último valor, na ordem', () => {
    expect(text(run('print("a")\nb = 2\nb * 3'))).toBe('a\n6\n');
    expect(run('c = 1').parts).toEqual([]);
    expect(run('c;').parts).toEqual([]);
    expect(run('None').parts).toEqual([]);
    expect(run('').error).toBeNull();
    expect(text(run('b'))).toBe('2\n');
  });

  it('tabela grande vem em parte, com o total', () => {
    const t = table(run('import numpy as np\npd.DataFrame(np.arange(400_000).reshape(10_000, 40))'));
    expect([t.rows.length, t.columns.length, t.total]).toEqual([50, 30, [10_000, 40]]);
    expect(tableSummary(t)).toBe('Primeiras 50 de 10.000 linhas e primeiras 30 de 40 colunas');
  });

  it('tabela, coluna e agrupamento mantêm nomes, ausentes e formato dos números', () => {
    const t = table(run('pd.DataFrame({"a": [1, 2], "b": [1.5, None], "c": ["x", None], "d": pd.to_datetime(["2026-01-02", "2026-01-03"])})'));
    expect(t.columns).toEqual(['a', 'b', 'c', 'd']);
    expect(t.numeric).toEqual([true, true, false, false]);
    expect(t.rows.map((r) => r.cells)).toEqual([['1', '1.5', 'x', '2026-01-02'], ['2', 'nan', 'nan', '2026-01-03']]);
    expect(t.rows[1]!.empty).toEqual([false, true, true, false]);
    const g = table(run('pd.DataFrame({"l": ["A", "A"], "m": [1, 2], "v": [108264.5, 0.1 + 0.2]}).groupby(["l", "m"])["v"].sum()'));
    expect([g.index, g.columns, g.rows.map((r) => [...r.head, ...r.cells])]).toEqual([['l', 'm'], ['v'], [['A', '1', '108264.5'], ['A', '2', '0.3']]]);
    expect(tableSummary(table(run('pedidos.head(1)[["id"]]')))).toBe('1 linha e 1 coluna');
    expect(table(run('pd.DataFrame()')).total).toEqual([0, 0]);
    // Nome repetido, coluna em dois níveis e valor estranho não quebram
    expect(table(run('pd.concat([pedidos[["id"]], pedidos[["id"]]], axis=1).head(2)')).columns).toEqual(['id', 'id']);
    expect(table(run('pedidos.groupby("status").agg({"frete": ["sum", "mean"]})')).columns).toEqual(['frete / sum', 'frete / mean']);
    expect(table(run('pd.DataFrame({"a": [[1, 2], {"b": 1}]})')).rows[0]!.cells).toEqual(['[1, 2]']);
  });

  it('display mostra várias coisas na mesma célula', () => {
    expect(text(run('display(pedidos.head(1), 3)\nprint("fim")'))).toBe('[table]3\nfim\n');
    const many = run('for i in range(40): display(pedidos.head(1))');
    expect([many.parts.length, many.dropped]).toEqual([30, 10]);
  });

  it('texto sem fim é cortado e contado', () => {
    const r = run('for i in range(5000): print("0123456789")');
    expect(text(r)).toHaveLength(20_000);
    expect(r.cut).toBe(35_000);
  });

  it('gráfico vem como imagem, com título e eixos, no ponto do plt.show', () => {
    const r = run('import matplotlib.pyplot as plt\nprint("antes")\nplt.plot([1, 2])\nplt.title("Ação")\nplt.xlabel("Mês")\nplt.show()\nprint("depois")');
    expect(text(r)).toBe('antes\n[figure]depois\n');
    expect(figure(r).image).toContain('<svg');
    expect(figureText(figure(r))).toBe('Gráfico. Ação, eixo horizontal: Mês');
    // Sem plt.show, e sem o texto do objeto
    expect(text(run('pedidos.groupby("status").size().plot.bar()'))).toBe('[figure]');
    expect(run('1').parts).toHaveLength(1);
    expect(figure(run('import numpy as np\nplt.scatter(np.random.rand(40_000), np.random.rand(40_000), c=np.random.rand(40_000))')).format).toBe('png');
  }, 30_000);

  it('erro guarda o que já apareceu, a linha e a célula de origem', () => {
    const r = run('print("ok")\n\n1 / 0');
    expect(text(r)).toBe('ok\n');
    expect(r.error).toMatchObject({ type: 'ZeroDivisionError', line: 3, other: null });
    fresh();
    run('def f(n):\n    return 1 / n');
    expect(run('x = 1\nf(0)').error).toMatchObject({ line: 2, other: { number: 2, line: 2 } });
    expect(run('a = 1\nif a = 2:\n    pass').error).toMatchObject({ type: 'SyntaxError', line: 2 });
  });
});

describe('erros em português, com as mensagens reais do Python', () => {
  const cases: [string, RegExp][] = [
    ['pedidos["statu"]', /coluna ou o rótulo `statu`.*quis dizer `status`/],
    ['pedidos["xyzw"]', /`xyzw` não existe.*dicionário/],
    ['pedidos[["id", "nada"]]', /colunas pedidas não existem/],
    ['pedidos.groupby("lojas")', /`lojas` não existe/],
    ['{"a": 1}["b"]', /chave `b`.*\.get/],
    ['pedidos.hed()', /tabela\).*não tem `hed`.*`head`/],
    ['pedidos.stats', /`status`/],
    ['[3, 1].sort().append(2)', /é `None`/],
    ['pedidos["id"].dt.year', /pd\.to_datetime/],
    ['pedidos["id"].str.upper()', /astype\(str\)/],
    ['import sklearn', /`sklearn` não acompanha o Dada.*`pandas`, `numpy` e `matplotlib`/],
    ['import panda', /quis dizer `pandas`/],
    ['from pandas import nada', /linha do `import`/],
    ['pedido', /quis dizer `pedidos`/],
    ['nome_que_falta', /outra célula/],
    ['del pd\npd.read_csv("pedidos.csv")', /import pandas as pd/],
    ['np.array([1])', /import numpy as np/],
    ['t = 0\ndef soma():\n    t += 1\nsoma()', /`t` é usada na função/],
    ['"a" + 1', /não junta texto com número inteiro/],
    ['1 + "a"', /número inteiro e texto/],
    ['None + 1', /nada \(`None`\) e número inteiro/],
    ['"a" < 1', /comparar texto com número inteiro/],
    ['x = 5\nx()', /não é função: é número inteiro/],
    ['pedidos()', /não é função: é tabela/],
    ['def f(a, b): pass\nf(1)', /Falta informar `b`/],
    ['def f(a, b): pass\nf()', /Falta informar `a` e `b`/],
    ['def f(a): pass\nf(1, 2)', /mais valores/],
    ['pedidos.head(linhas=3)', /opção `linhas`/],
    ['for i in 5: pass', /range\(n\)/],
    ['(5)[0]', /colchetes em número inteiro/],
    ['[1]["a"]', /número inteiro, como/],
    ['pedidos[pedidos["id"] > 1 and pedidos["id"] < 5]', /`&` no lugar de `and`/],
    ['float("R$ 10")', /`R\$ 10` não pode virar número/],
    ['int("dez")', /`dez` não pode virar número/],
    ['pd.to_numeric(pd.Series(["a combinar"]))', /errors="coerce"/],
    ['pd.Series(["10", "x"]).astype(float)', /`x` não pode virar número/],
    ['pd.to_datetime("2026-13-45")', /datas/],
    ['pd.to_datetime(pd.Series(["31/12/2026"]), format="%Y-%m-%d")', /datas/],
    ['pedidos["n"] = [1, 2]', /tamanho diferente/],
    ['a, b = 1, 2, 3', /quantidade de nomes/],
    ['[1, 2, 3][3]', /começa em zero/],
    ['1 / 0', /divisão por zero/],
    ['pd.read_csv("pedido.csv")', /quis dizer `pedidos\.csv`.*seu computador/],
    ['pd.read_csv("C:/Users/clientes.xlsx")', /Os desta base são `pedidos\.csv` e `produtos\.csv`/],
    ['a = pd.DataFrame({"k": [1, 1]})\na.merge(a, on="k", validate="one_to_one")', /validate/],
    ['assert 1 == 2', /`assert` é falsa/],
    ['def f(): return f()\nf()', /chamou a si mesma/],
    ['b"\\xff".decode()', /encoding/],
    ['exit()', /encerrar|ainda não existe/],
    ['raise SystemExit', /encerrar/],
    ['x = "a" * 10**10', /memória/],
    ['from urllib.request import urlopen\nurlopen("https://example.com")', /não acessa a internet/],
    // Escrita
    ['if True\n    pass', /dois-pontos/],
    ['if True:\npass', /Falta o recuo/],
    ['x = 1\n  y = 2', /recuo que não deveria/],
    ['if True:\n    x = 1\n  y = 2', /recuo desta linha não combina/],
    ['print((1, 2)', /`\(` aberto aqui não foi fechado/],
    ['print(1))', /`\)` sobrando/],
    ['x = [1, 2)', /não é o par/],
    ['x = "abc', /aspas abertas/],
    ['x = 1\nif x = 1:\n    pass', /use `==`/],
    ['x = [1 2]', /vírgula/],
    ['print "a"', /`print\(valor\)`/],
    ['1 = x', /lado esquerdo/],
    ['return 1', /dentro de uma função/],
    ['print(“a”)', /aspas curvas/],
    ['x = = 1', /não entendeu esta linha/],
  ];
  it.each(cases)('%s', (code, expected) => {
    fresh();
    const { error } = run(code);
    expect(error, 'precisa dar erro').not.toBeNull();
    expect(explainPython(error!, files), `${error!.type}: ${error!.message}`).toMatch(expected);
  });
});
