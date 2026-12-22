# Arquitetura

```text
electron/main.cjs      janela, segurança, diálogos de arquivo
electron/storage.cjs   gravação em disco (sem Electron, testável)
electron/python.cjs    entrega os arquivos do Python por um endereço interno
electron/requests.cjs  decide o que a interface pode pedir
electron/preload.cjs   ponte mínima: window.dada
        │
src/store/             estado (Zustand), esquema dos dados (Zod), transições
src/domain/            regras puras: correção, sessão, variações, XP, sequência, FSRS, mapa, tempo, evolução, triagem, entrevista
src/domain/git/        simulador de Git e GitHub, também puro
src/content/           trilhas, variações, bases, desafios e missões de treino, cargos e assuntos de entrevista, validados nos testes
src/sql/               SQLite em processo separado e a conversa com ele
src/python/            Python em processo separado e a conversa com ele
src/features/          telas
src/widgets/           visuais interativos
src/ui/                peças comuns, marca e ícones
```

A dependência só desce: telas usam o estado, o estado usa o domínio, o domínio não usa ninguém.

## Caminho de uma lição

1. `LessonPage` mostra a explicação e monta a lista de exercícios.
2. `Session` corrige com `isCorrect` e devolve ao fim da fila o que foi errado.
3. Ao terminar, `finish()` em `store/progress.ts` recebe os dados e a hora e devolve dados novos: XP, sequência, agenda e conquistas de uma vez.
4. O estado muda e, 300 ms depois, é gravado. Se a janela fechar antes, a gravação é feita na hora.

## Caminho de uma variação

1. `buildPractice`, em `domain/variation.ts`, escolhe as variações das lições concluídas. Cada lição entra ao menos uma vez, e o restante segue o peso das dificuldades.
2. `build` sorteia os valores, faz as contas e preenche os textos. As contas passam pelo leitor de `domain/formula.ts` e **nunca são executadas como código**. O sorteio entra por parâmetro.
3. O resultado é um exercício comum, então `Session` e `isCorrect` são os mesmos das lições.
4. `finish()` atualiza o desempenho por lição e o XP do dia, sem tocar na agenda de revisão.

## Bases de treino

`scripts/bases.mjs` gera os CSV com semente fixa, e eles ficam versionados em `src/content/bases/<id>/`. O dicionário é o `<id>.yaml` ao lado. O dicionário vai no código principal, e cada CSV vira um arquivo separado, lido só quando alguém abre a tabela. Os testes carregam tudo no SQLite que vem no Node e executam as consultas do dicionário.

## Caminho de uma consulta SQL

1. `SqlPage` e `SqlChallengePage` criam um `SqlLab`, em `sql/lab.ts`, que abre um Web Worker com o SQLite e carrega os CSV da base. O editor e o motor só são lidos ao entrar no ambiente.
2. O worker monta a base uma vez, com índices nas ligações, e abre dela a cópia de treino. Restaurar é trocar a cópia.
3. `runSql` executa os comandos, devolve até 500 linhas do último resultado e conta o total.
4. Cancelar, ou passar de 10 segundos, encerra o worker e cria outro. É o único jeito de parar uma consulta sem fim, e por isso a cópia volta ao original.
5. Na correção, a consulta da pessoa e a solução rodam em **duas cópias novas**. `difference`, em `domain/sql.ts`, compara os resultados sem olhar o texto escrito.
6. `explainError`, no mesmo arquivo, traduz o erro. A mensagem original continua na tela.

A escolha do motor está no [ADR 0005](adr/0005-sqlite-em-worker.md).

## Caminho de um gráfico

1. As escolhas formam um `Chart`, em `domain/chart.ts`. `problem` diz o que falta, e `advice` comenta a leitura sem impedir nada.
2. `chartQuery` gera o SQL sobre o assunto da base. Nomes de coluna vêm só do dicionário, e valores de filtro vão como parâmetros, nunca no texto.
3. O mesmo worker do SQL responde. Uma segunda consulta, sem divisão, calcula o total geral com a mesma regra da medida.
4. `chartData` ordena, completa períodos sem linhas e reúne o excesso de categorias. `ChartView` desenha em HTML e SVG próprios, sem biblioteca.
5. O painel guarda as escolhas, não os resultados, e recalcula ao abrir.

## Caminho de um comando de Git

1. O terminal e os botões chamam a mesma função, `run`, em `domain/git/commands.ts`. O botão só escreve o comando pela pessoa. O texto é lido ali e **nunca chega ao sistema**.
2. `run` recebe o repositório e a hora e devolve um repositório novo, a saída no formato do Git e uma explicação em português. Se algo pode se perder, devolve um pedido de confirmação e não muda nada.
3. `merge3`, em `lines.ts`, junta por linhas. Atende `merge`, `pull`, `revert` e o merge do pull request.
4. O remoto faz parte do mesmo valor. O que está lá só aparece no histórico depois de um `fetch`, porque o desenho usa apenas o que o computador já conhece.
5. Nas missões, `progress`, em `mission.ts`, confere os objetivos pelo estado do repositório, sem olhar os comandos usados. `solve` dá o XP, como nos outros desafios.

A escolha do simulador está no [ADR 0006](adr/0006-simulador-de-git.md).

## Caminho de uma célula de Python

1. `PythonLab`, em `python/lab.ts`, abre um Web Worker. Ele carrega o Pyodide e o pandas de `dada-python://app/` e grava os CSV da base num disco que só existe na memória.
2. `useRunner`, em `features/`, põe as células em fila e guarda os resultados na memória.
3. `cell.py` executa a célula, guarda o que ela imprime, o valor da última linha, os gráficos em SVG e o erro. Devolve **só dados**, conferidos por um esquema antes de ir à tela.
4. `explainPython`, em `domain/python.ts`, explica o erro em português. A mensagem original continua na tela.
5. O gráfico é exibido como imagem, então nada dentro dele é executado.
6. Num desafio, `check`, em `cell.py`, executa as células e a solução em ambientes novos, numa pasta à parte, com os arquivos originais. As variáveis do notebook ficam intactas. `judge`, em `domain/python-challenge.ts`, compara os dois resultados e diz a diferença.
7. Parar, ou passar de 30 segundos, encerra o worker e cria outro. O preparo não conta no limite.

A escolha está no [ADR 0007](adr/0007-python-com-pyodide.md).

## Dados

Um arquivo, `dada.json`, com o esquema em `src/store/schema.ts`.

| Situação | Onde fica |
|---|---|
| Instalado | `%APPDATA%\Dada\dados` |
| Portátil | `DadaDados`, ao lado do executável |
| Portátil em pasta sem permissão de escrita | `%APPDATA%\Dada\dados` |
| Testes | O caminho em `DADA_DATA_DIR` |

- A gravação vai para um arquivo temporário e só então substitui o atual. O anterior vira `dada.anterior.json`.
- Um arquivo que não abre ou não segue o esquema é renomeado para `dada.corrompido-<hora>.json`, e o anterior assume.
- O esquema está na versão 6. Dados das versões 1 a 5 são convertidos por `parseData`, um passo de cada vez, tanto ao abrir quanto ao restaurar uma cópia. Antes de gravar num formato mais novo, `storage.cjs` guarda o arquivo antigo com o número dele, como `dada.v2.json`; se a cópia falhar, nada é substituído. O Dada 0.1 lê só o formato 1, o 0.2, até o 2, o 0.3, até o 3, o 0.4, até o 4, e o 0.5, até o 5. O guia do usuário explica como voltar.
- `placements` guarda o ponto de partida de cada trilha. Lição dispensada não é gravada: é a que vem antes dele e não foi concluída. `opened` lista as lições já liberadas e só cresce, e `completed` guarda quando a trilha foi concluída. Os dois existem para que uma lição nova no meio de uma trilha publicada não feche nada para quem já a estuda.
- As variações guardam só dois números por lição em `practice`, com peso maior para o recente, e o XP do dia em `practiceXp`.
- O tempo fica em `study`, em segundos por dia e origem (id da trilha, `revisao`, `cartoes`, `mapas`, `treino-sql`, `treino-graficos`, `treino-git`, `treino-python` ou `entrevistas`). `useStudyTime` colhe os sinais da tela e `domain/study.ts` decide o que conta. O acumulado vai ao estado a cada 30 s, ao sair da tela e ao fechar a janela.
- Desafios de treino ficam em `solved`, com a data da primeira solução e se a resposta foi vista antes. As consultas ficam em `queries`, por base, e os painéis de gráficos, em `boards`.
- `repo` guarda o repositório do treino livre de Git, ou nulo. As missões em andamento ficam só na memória. `notebooks` guarda o nome, a base e as células de cada notebook. Resultados não são gravados.
- `jobs` guarda as vagas: cargo, senioridade, dados opcionais e os assuntos marcados, com a avaliação de 0 a 3 ou nulo. A descrição colada é lida por `findTopics`, em `domain/interview.ts`, e só existe no componente enquanto ele está aberto.
- O preparo não é gravado: `buildPrep`, em `domain/prep.ts`, o calcula a cada abertura com a vaga, o conteúdo e o progresso. São guardadas só as escolhas: etapas puladas (`jobs[].skipped`), anotação, arquivamento e resumos lidos (`read`). `stories` guarda as histórias de experiência, sem ligação com uma vaga.
- A simulação de entrevista fica em `jobs[].simulations`, gravada ao começar. `domain/simulation.ts` monta (`buildSimulation`), diz o próximo passo a partir do que já foi respondido (`nextStep`) e resume (`reportOf`). Por isso, retomar não precisa de estado próprio. As respostas guardam pontos marcados e total, para o relatório continuar valendo se a pergunta sair do conteúdo. A prática usa os desafios dos treinos sem tocar em `solved`. `fromPrep`, no estado da tela, lembra de qual preparo a pessoa saiu para saber aonde voltar.
- Conceitos aprendidos não são gravados: saem de `lessons[id].firstAt` e do conteúdo, em `domain/evolution.ts`.
- O progresso aponta para `id-da-lição/id-do-exercício`. Por isso **ids publicados não mudam**. Se um exercício sair do conteúdo, a agenda dele é ignorada.

## Segurança

- Interface sem Node.js: `contextIsolation`, `sandbox` e `nodeIntegration: false`.
- A ponte expõe só ler, salvar, exportar, importar e informações do app. O processo principal confere a origem de cada pedido.
- Navegação, novas janelas, permissões, qualquer requisição de rede e a leitura de arquivos fora da pasta da interface são bloqueadas. Só o modo de desenvolvimento (`npm run dev`) fica sem os dois últimos bloqueios.
- Texto do conteúdo e da pessoa é sempre renderizado como texto, nunca como HTML.

## Testes

| Comando | Cobre |
|---|---|
| `npm test` | Regras, gravação em disco, consistência de todo o conteúdo, 200 sorteios de cada variação, bases de treino, as 30 soluções de SQL, os números dos 15 desafios de gráficos, as mensagens de erro, o simulador de Git contra casos gravados do Git real, as 12 missões, os arquivos e as licenças do Python, resultados e erros de células executadas no Python que acompanha o app, os 15 desafios de Python, com outros caminhos e enganos comuns, e contas dos visuais |
| `npm run spec` | Formato das specs |
| `npm run test:e2e` | App real: jornada completa, níveis e triagem, isolamento, cartões, mapas, bases de treino, ambiente de SQL com os 30 desafios, ambiente de gráficos com os 15, treino de Git com as 12 missões, notebook de Python com os 15 desafios, o isolamento e o limite de tempo, variações das dez trilhas e todas as lições com todos os exercícios resolvidos. Salva imagens em `test-results/` |

`node scripts/git-casos.mjs` grava de novo os casos do Git real. Só é preciso ao mudar os casos, e exige o Git instalado.

Para testar um executável: `$env:DADA_EXE="release\win-unpacked\Dada.exe"; npm run test:e2e`.
