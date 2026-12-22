// Resultado de uma célula de Python e a explicação dos erros.
import { z } from 'zod';
import { closest, list } from './sql';

const table = z.object({
  kind: z.literal('table'),
  index: z.array(z.string()),
  columns: z.array(z.string()),
  numeric: z.array(z.boolean()),
  rows: z.array(z.object({ head: z.array(z.string()), cells: z.array(z.string()), empty: z.array(z.boolean()) })),
  total: z.tuple([z.number(), z.number()]),
});
const figure = z.object({
  kind: z.literal('figure'),
  format: z.enum(['svg', 'png']),
  image: z.string(),
  title: z.string(),
  axes: z.array(z.object({ title: z.string(), x: z.string(), y: z.string() })),
});
export const errorSchema = z.object({
  type: z.string(),
  message: z.string(),
  /** Linha desta célula em que o erro apareceu. */
  line: z.number().nullable(),
  /** O erro nasceu em uma função criada em outra célula. */
  other: z.object({ number: z.number(), line: z.number() }).nullable(),
  pandas: z.boolean(),
  name: z.string().nullable(),
  known: z.array(z.string()),
});

/** O código da pessoa roda junto de quem monta isto, então tudo é conferido antes de ir à tela. */
export const cellResultSchema = z.object({
  parts: z.array(z.discriminatedUnion('kind', [z.object({ kind: z.literal('text'), text: z.string() }), table, figure])),
  /** Caracteres de texto e tabelas ou gráficos que ficaram de fora. */
  cut: z.number(),
  dropped: z.number(),
  error: errorSchema.nullable(),
});
export type CellResult = z.infer<typeof cellResultSchema>;
export type CellTable = z.infer<typeof table>;
export type CellFigure = z.infer<typeof figure>;
export type CellError = z.infer<typeof errorSchema>;

export const LIBRARIES = ['pandas', 'numpy', 'matplotlib'];

export function tableSummary({ rows, columns, total: [r, c] }: CellTable): string {
  const n = (k: number, one: string, many: string) => `${k.toLocaleString('pt-BR')} ${k === 1 ? one : many}`;
  return [
    rows.length < r ? `Primeiras ${rows.length} de ${n(r, 'linha', 'linhas')}` : n(r, 'linha', 'linhas'),
    columns.length < c ? `primeiras ${columns.length} de ${n(c, 'coluna', 'colunas')}` : n(c, 'coluna', 'colunas'),
  ].join(' e ');
}

/** Título e eixos, para quem não vê a imagem. */
export function figureText({ title, axes }: CellFigure): string {
  const each = axes.map((a) => [a.title, a.x && `eixo horizontal: ${a.x}`, a.y && `eixo vertical: ${a.y}`].filter(Boolean).join(', ')).filter(Boolean);
  const text = [title, ...each].filter(Boolean).join('; ');
  return text ? `Gráfico. ${text}` : 'Gráfico sem título nem nomes nos eixos';
}

const TYPES: Record<string, string> = { str: 'texto', int: 'número inteiro', float: 'número decimal', list: 'lista', dict: 'dicionário', NoneType: 'nada (`None`)', tuple: 'tupla', bool: 'verdadeiro ou falso', set: 'conjunto', DataFrame: 'tabela', Series: 'coluna', function: 'função' };
const type = (t: string) => TYPES[t] ?? `\`${t}\``;

function syntax({ type: kind, message: m }: CellError): string {
  let x: RegExpMatchArray | null;
  if (/expected an indented block/.test(m)) return 'Falta o recuo. Depois de uma linha que termina em `:`, a próxima precisa começar com quatro espaços.';
  if (/unexpected indent/.test(m)) return 'Esta linha tem um recuo que não deveria ter. Só há recuo depois de uma linha que termina em `:`.';
  if (/unindent does not match|inconsistent use of tabs/.test(m) || kind === 'TabError') return 'O recuo desta linha não combina com o das anteriores. Use sempre quatro espaços.';
  if ((x = m.match(/^'(.)' was never closed/))) return `O \`${x[1]}\` aberto aqui não foi fechado.`;
  if ((x = m.match(/^unmatched '(.)'/))) return `Há um \`${x[1]}\` sobrando, ou falta abrir o par dele.`;
  if (/does not match opening parenthesis/.test(m)) return 'O parêntese, colchete ou chave que fecha não é o par do que abriu.';
  if (/^unterminated/.test(m)) return 'Há aspas abertas que não foram fechadas.';
  if (/^expected ':'/.test(m)) return 'Faltam os dois-pontos, `:`, no fim da linha.';
  if (/^cannot assign to/.test(m)) return 'O lado esquerdo do `=` precisa ser um nome, uma coluna ou uma posição, e não um valor ou uma conta.';
  if (/Maybe you meant '=='/.test(m)) return 'Para comparar, use `==`. Um `=` sozinho guarda um valor.';
  if (/Perhaps you forgot a comma/.test(m)) return 'Parece faltar uma vírgula entre dois valores.';
  if (/Missing parentheses in call to 'print'/.test(m)) return 'O `print` precisa de parênteses: `print(valor)`.';
  if (/outside function/.test(m)) return 'O `return` só pode ser usado dentro de uma função. Confira o recuo.';
  if (/invalid character|invalid non-printable/.test(m)) return 'Há um caractere que o Python não reconhece, como aspas curvas copiadas de um texto. Digite-o de novo.';
  return 'O Python não entendeu esta linha. Confira parênteses, aspas, vírgulas e os dois-pontos. Às vezes o engano está na linha de cima.';
}

/** Explica em português os erros mais comuns. A mensagem original é mostrada à parte. */
export function explainPython(e: CellError, files: string[] = []): string {
  const { message: m } = e;
  let x: RegExpMatchArray | null;
  if (['SyntaxError', 'IndentationError', 'TabError'].includes(e.type)) return syntax(e);
  switch (e.type) {
    case 'ModuleNotFoundError': case 'ImportError': {
      if (e.type === 'ImportError' && /cannot import name/.test(m)) return `A biblioteca existe, mas não tem esse nome dentro dela. Confira a escrita na linha do \`import\`.`;
      const name = e.name?.split('.')[0];
      const near = name && closest(name, LIBRARIES);
      if (near && near !== name) return `Não há biblioteca chamada \`${name}\`. Você quis dizer \`${near}\`?`;
      return `A biblioteca ${name ? `\`${name}\` ` : ''}não acompanha o Dada, e não é possível instalar outras aqui. Estão disponíveis ${list(LIBRARIES)} e as que já vêm com o Python.`;
    }
    case 'UnboundLocalError': return `A variável \`${m.match(/'(\w+)'/)?.[1] ?? ''}\` é usada na função antes de receber um valor. Passe-a como parâmetro ou dê um valor a ela antes.`;
    case 'NameError': {
      if (e.name === 'pd') return 'O apelido `pd` ainda não existe. Execute a célula com `import pandas as pd` ou escreva essa linha antes.';
      if (e.name === 'plt') return 'O apelido `plt` ainda não existe. Execute a célula com `import matplotlib.pyplot as plt` ou escreva essa linha antes.';
      if (e.name === 'np') return 'O apelido `np` ainda não existe. Execute a célula com `import numpy as np` ou escreva essa linha antes.';
      const near = e.name && closest(e.name, e.known);
      return `O nome \`${e.name}\` ainda não existe. ${near ? `Você quis dizer \`${near}\`?` : 'Se ele é criado em outra célula, execute-a antes. Se é um texto, coloque entre aspas.'}`;
    }
    case 'KeyError': {
      const key = m.replace(/^['"]|['"]$/g, '');
      if (/not in index|are in the \[columns\]/.test(m)) return 'Uma ou mais colunas pedidas não existem na tabela. Confira os nomes no dicionário ou com `.columns`.';
      if (e.pandas) {
        const near = closest(key, e.known);
        return `A coluna ou o rótulo \`${key}\` não existe na tabela. ${near && near !== key ? `Você quis dizer \`${near}\`? ` : ''}Confira os nomes no dicionário ou com \`.columns\`.`;
      }
      return `A chave \`${key}\` não existe no dicionário. Confira a escrita ou use \`.get(chave)\`, que devolve \`None\` quando ela falta.`;
    }
    case 'AttributeError': {
      if (/^'NoneType' object/.test(m)) return 'O valor antes do ponto é `None`. Alguma função devolveu nada, o que é comum quando falta o `return` ou quando o método altera a lista no lugar, como `append` e `sort`.';
      if ((x = m.match(/^Can only use \.(\w+) accessor/))) return x[1] === 'dt' ? 'Só colunas de data têm `.dt`. Converta antes com `pd.to_datetime`.' : `Só colunas de texto têm \`.${x[1]}\`. Converta antes com \`.astype(str)\`.`;
      const near = e.name && closest(e.name, e.known);
      const owner = m.match(/^'(\w+)' object/)?.[1] ?? m.match(/^module '([\w.]+)'/)?.[1];
      return `${owner ? `O que está antes do ponto (${TYPES[owner] ?? `\`${owner}\``})` : 'O valor antes do ponto'} não tem \`${e.name ?? 'esse nome'}\`. ${near && near !== e.name ? `Você quis dizer \`${near}\`?` : 'Confira a escrita.'}`;
    }
    case 'TypeError':
      if ((x = m.match(/^can only concatenate str \(not "(\w+)"\) to str/))) return `O \`+\` não junta texto com ${type(x[1]!)}. Converta com \`str(...)\` ou use \`f"texto {valor}"\`.`;
      if ((x = m.match(/^unsupported operand type\(s\) for (\S+): '(\w+)' and '(\w+)'/))) return `A operação \`${x[1]!.replace(':', '')}\` não funciona entre ${type(x[2]!)} e ${type(x[3]!)}. Se um deles é um número guardado como texto, converta com \`int\`, \`float\` ou \`pd.to_numeric\`.`;
      if ((x = m.match(/^'(\S+)' not supported between instances of '(\w+)' and '(\w+)'/))) return `Não dá para comparar ${type(x[2]!)} com ${type(x[3]!)} usando \`${x[1]}\`. Converta um deles antes.`;
      if ((x = m.match(/^'(\w+)' object is not callable/))) return `Você usou parênteses depois de algo que não é função: é ${type(x[1]!)}. Para uma coluna ou posição, use colchetes. Isso também acontece quando uma variável recebe o nome de uma função, como \`sum\` ou \`list\`.`;
      if ((x = m.match(/missing (\d+) required positional arguments?: (.+)$/))) return `Falta informar ${x[2]!.replace(/'/g, '`').replace(/ and /g, ' e ')} ao chamar a função.`;
      if (/takes .* positional arguments? but/.test(m)) return 'A função recebeu mais valores do que aceita. Confira o que vai entre os parênteses.';
      if (/got an unexpected keyword argument/.test(m)) return `A função não tem a opção \`${m.match(/argument '(\w+)'/)?.[1] ?? ''}\`. Confira a escrita.`;
      if ((x = m.match(/^'(\w+)' object is not (iterable|subscriptable)/))) return x[2] === 'iterable' ? `Não dá para percorrer ${type(x[1]!)} com \`for\`. Para repetir uma quantidade de vezes, use \`range(n)\`.` : `Não dá para usar colchetes em ${type(x[1]!)}.`;
      if (/list indices must be integers/.test(m)) return 'A posição de uma lista precisa ser um número inteiro, como `lista[0]`.';
      return 'A operação recebeu um tipo de valor que não aceita. Use `type(valor)` para ver o tipo de cada um.';
    case 'ValueError': case 'DateParseError': case 'OutOfBoundsDatetime':
      if (/truth value of a (Series|DataFrame)/.test(m)) return 'Uma coluna inteira não é só verdadeira ou falsa. Para combinar filtros, use `&` no lugar de `and`, `|` no lugar de `or`, e cada condição entre parênteses.';
      if ((x = m.match(/^(?:could not convert string to float|invalid literal for int\(\) with base 10): (.+)$/))) return `O texto ${x[1]!.replace(/^['"]|['"]$/g, '`')} não pode virar número. Limpe o texto antes ou, em uma coluna, use \`pd.to_numeric(..., errors="coerce")\`.`;
      if (/^Unable to parse string/.test(m)) return 'Há um texto na coluna que não pode virar número. Com `errors="coerce"`, o que não converte vira ausente.';
      if (e.type !== 'ValueError' || /doesn't match format|unconverted data|does not match format|Unknown datetime/.test(m)) return 'Uma das datas não está no formato indicado. Confira o `format` ou use `errors="coerce"` para deixá-la como ausente e investigar depois.';
      if (/[Ll]ength (of values|mismatch)|arrays must (all )?be (of )?(the )?same length/i.test(m)) return 'As quantidades não combinam: a coluna ou lista tem um tamanho diferente do da tabela.';
      if (/not enough values to unpack|too many values to unpack/.test(m)) return 'A quantidade de nomes à esquerda do `=` é diferente da quantidade de valores à direita.';
      return 'O valor tem o tipo certo, mas não serve para esta operação. A mensagem original diz o motivo.';
    case 'RuntimeError':
      if (/TLS|network|thread/i.test(m)) return /thread/i.test(m) ? 'O notebook não executa código em paralelo.' : 'O notebook não acessa a internet. Use as tabelas da base ou crie os dados no código.';
      break;
    case 'IndexError': return 'A posição pedida não existe. A contagem começa em zero, então o último item de uma lista de 3 é o de posição 2. Confira o tamanho com `len`.';
    case 'ZeroDivisionError': return 'Houve uma divisão por zero. Confira o divisor antes da conta.';
    case 'FileNotFoundError': {
      const file = m.match(/'([^']+)'/)?.[1] ?? '';
      const near = closest(file, files);
      return `Não há arquivo chamado \`${file}\`. ${near && near !== file ? `Você quis dizer \`${near}\`?` : files.length ? `Os desta base são ${list(files)}.` : ''} O notebook não acessa os arquivos do seu computador.`;
    }
    case 'MergeError': return 'A junção não passou na conferência de `validate`: há chaves repetidas onde deveria haver uma só. Procure as repetidas com `duplicated`.';
    case 'AssertionError': return 'A condição do `assert` é falsa: o resultado não é o que o teste esperava.';
    case 'RecursionError': return 'Uma função chamou a si mesma vezes demais. Confira a condição que a faz parar.';
    case 'MemoryError': case 'OverflowError': return 'O resultado ficou grande demais para a memória do notebook. Trabalhe com menos linhas ou colunas.';
    case 'SystemExit': return 'O código pediu para encerrar o programa. No notebook, basta deixar a célula terminar.';
    case 'UnicodeDecodeError': return 'O arquivo não está no formato de texto esperado. Confira a opção `encoding`.';
    case 'JsException': case 'URLError': case 'ConnectionError': case 'HTTPError': return 'O notebook não acessa a internet. Use as tabelas da base ou crie os dados no código.';
    case 'EOFError': case 'OSError': case 'BlockingIOError':
      if (/I\/O error|EOF|reading a line/i.test(m)) return 'O `input` não funciona aqui. Coloque o valor direto em uma variável.';
      return 'O notebook não acessa a internet nem os arquivos do seu computador. Use as tabelas da base ou crie os dados no código.';
  }
  return 'O código parou por um erro. A mensagem original, em inglês, diz o motivo.';
}
