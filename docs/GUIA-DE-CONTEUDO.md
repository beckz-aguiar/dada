# Guia de conteúdo

As trilhas são arquivos YAML em `src/content/trilhas/`. Para criar uma, copie uma existente, troque o texto e rode `npm test`. O teste aponta o que estiver errado.

## Estrutura

```yaml
id: airflow                # único e definitivo
title: Apache Airflow
area: Ferramentas          # Base, Engenharia, Análise e BI, Ciência e ML ou Ferramentas
order: 11
color: '#4F4A93'           # a cor da área, veja docs/MARCA.md
icon: Workflow             # nome registrado em src/ui/Icon.tsx
description: Uma frase sobre o que a pessoa vai saber fazer.
reviewedAt: '2026-12-22'   # quando alguém conferiu o conteúdo
lessons:
  - id: airflow-dags
    level: iniciante       # opcional, veja "Níveis e triagem"
    title: O desenho do pipeline
    summary: DAG, tarefa e dependência.
    steps: []              # dois ou mais
    exercises: []          # cinco ou mais, com três formatos ou mais
```

## Níveis e triagem

Ponha `level` em **todas** as lições da trilha ou em nenhuma, na ordem `iniciante`, `basico`, `intermediario` e `avancado`. Só divida em níveis uma trilha que tenha lições de verdade em cada um.

Trilha com níveis precisa de uma triagem em `src/content/triagem/`, com o mesmo nome do arquivo da trilha. São **duas perguntas por lição**, na ordem das lições, menos no último nível, e no máximo 12:

```yaml
- id: t1
  lesson: fundamentos-dado
  q: Numa tabela de clientes, o que uma linha representa?
  correct: Um cliente
  wrong: [Uma característica dos clientes, O total de clientes, O tipo de um valor]
  why: Cada linha é um registro. As características ficam nas colunas.
```

- São sempre três erradas. A tela acrescenta "Não sei", então não escreva essa opção. `code` é opcional.
- Pergunte o essencial da lição, não um detalhe. Quem acerta as duas deve poder dispensá-la sem prejuízo.
- Não repita pergunta de exercício ou de variação. O teste confere.
- Se a resposta for um número pequeno, escreva a unidade, como "2 pedidos". Sozinho, ele se confunde com o atalho de teclado da opção.

**Lição nova em trilha publicada** pode entrar em qualquer posição: quem já estudou não perde nada. Só não mude a ordem das lições antigas entre si.

## Objetivos de estudo

`src/content/objetivos.yaml` lista os objetivos do tour e do Perfil. Cada um tem `id`, `title`, `description` e `trails`, com os ids das trilhas na ordem sugerida. Ao criar uma trilha, inclua o id dela nos objetivos em que faz sentido. O teste confere se todas existem.

## Passo da explicação

```yaml
- title: Tarefas com dependência
  text: |
    Aceita **negrito**, `código`, parágrafos e listas com hífen.
  code: |                  # opcional
    extrair >> transformar
  widget:                  # pelo menos um por lição
    kind: flow
    nodes:
      - {label: Extrair, detail: 'O que acontece aqui.'}
      - {label: Carregar, detail: 'E aqui.'}
  concept:                 # vira cartão, entra na biblioteca e no mapa
    term: DAG
    definition: Uma ou duas frases que façam sentido sozinhas.
```

**Visuais que você configura:** `flow` (2 a 6 `nodes` com `label` e `detail`) e `compare` (2 a 4 `options` com `label`, `detail`, `points` e `code` opcional).

**Visuais prontos**, só com `kind`:

| Nome | Mostra |
|---|---|
| `joins` | Tipos de JOIN |
| `groupby` | Agrupamento em SQL e pandas |
| `star` | Modelo estrela e o SQL gerado |
| `partition` | Dados lidos com e sem partição |
| `filter` | Contexto de filtro no DAX |
| `git` | Commits, branches e merge |
| `charts` | Os mesmos dados em quatro gráficos |
| `outlier` | Média e mediana |
| `normal` | Faixas da distribuição normal |
| `regression` | Ajuste de uma reta |
| `overfit` | Complexidade e erro |
| `threshold` | Limiar, precisão e recall |

## Exercícios

Todos têm `id`, `type`, `q` (pergunta) e `why` (explicação). `code` é opcional. A ordem na tela é sorteada.

```yaml
- {id: e1, type: choice, q: Pergunta?, correct: Certa, wrong: [Errada, Outra], why: Motivo.}
- {id: e2, type: multi, q: Pergunta?, correct: [A, B], wrong: [C], why: Motivo.}
- {id: e3, type: order, q: Ordene., items: [Primeiro, Segundo, Terceiro], why: Motivo.}
- {id: e4, type: match, q: Ligue., pairs: [[A, 1a], [B, 2b], [C, 3c]], why: Motivo.}
- {id: e5, type: fill, q: Complete., text: 'SELECT {{*}} FROM t', extra: [ALL], why: Motivo.}
- {id: e6, type: spot, q: Onde está o erro?, lines: [linha 1, linha 2], errorLine: 2, why: Motivo.}
- {id: e7, type: sort, q: Classifique., groups: {Grupo 1: [a, b], Grupo 2: [c]}, why: Motivo.}
```

## Variações

São os exercícios de "Continuar treinando", que mudam a cada sessão. Cada trilha tem um arquivo em `src/content/variacoes/`, com o mesmo nome do arquivo da trilha, e no mínimo três variações por lição. A chave é o id da lição.

Uma variação é um exercício comum, em qualquer formato, com três campos a mais:

| Campo | Para quê |
|---|---|
| `vars` | O que é sorteado: uma faixa (`from`, `to` e `step`, se não for de 1 em 1) ou uma lista |
| `calc` | Contas com o que foi sorteado, feitas na ordem em que aparecem |
| `when` | Condição para aceitar o sorteio. Se não for cumprida, sorteia de novo |

**Tema com conta: sorteie os números.**

```yaml
bi-indicadores:
  - id: v1
    type: choice
    vars:
      visitas: {from: 200, to: 800, step: 100}
      taxa: [4, 5, 8]
    calc:
      compras: visitas * taxa / 100
      resto: 100 - taxa
    q: 'De {visitas} visitas saíram {compras} compras. Qual é a conversão?'
    correct: '{taxa}%'
    wrong: ['{resto}%', '{compras}%']
    why: '{compras} ÷ {visitas} = {taxa}%.'
```

**Tema conceitual: sorteie a situação.** Cada item da lista leva junto a resposta, os enganos e o motivo.

```yaml
bi-graficos:
  - id: v1
    type: choice
    vars:
      c:
        - {q: Como a receita mudou no ano?, certa: Linhas, x: Barras, y: Pizza, m: Tempo pede linha.}
        - {q: Qual loja vende mais?, certa: Barras, x: Linhas, y: Dispersão, m: Comparação pede barra.}
        - {q: Preço e procura andam juntos?, certa: Dispersão, x: Barras, y: Pizza, m: Relação pede dispersão.}
    q: '"{c.q}" Que gráfico responde melhor?'
    correct: '{c.certa}'
    wrong: ['{c.x}', '{c.y}']
    why: '{c.m}'
```

Nos textos:

- `{nome}` mostra o valor, e `{c.campo}`, o campo do item sorteado. Um texto dentro de `vars` não é preenchido de novo.
- `{nome:1}` fixa uma casa decimal. `{nome:cru}` tira o ponto de milhar, para usar em código.
- Em lacuna, `{{palavra}}` é fixa e `{{{nome}}}` é sorteada.
- Um dicionário de Python escrito direto no texto seria lido como sorteio. Coloque a linha inteira num campo de `vars`.

As contas aceitam `+ - * / %`, comparações (valem 1 ou 0), `&&`, `||` e as funções `min`, `max`, `abs`, `round`, `sqrt`, `sum`, `mean` e `median`.

O teste sorteia 200 vezes cada variação e falha se a certa coincidir com uma errada. Ele **não** sabe se a conta ou o conceito estão corretos, nem se outra resposta também serviria. Para isso, leia os exemplos já preenchidos: `npm run variacoes -- bi` grava `test-results/variacoes-bi.md`.

## Bases de treino

Cada base tem um dicionário em `src/content/bases/<id>.yaml` e um CSV por tabela na pasta de mesmo nome. **Não edite os CSV**: mude `scripts/bases.mjs` e rode `npm run bases`. A semente é fixa, então todo mundo recebe os mesmos dados.

O dicionário tem `tables` (colunas, tipos, chaves e ligações), `issues` (problemas propositais) e `subjects` (visões já limpas, para gráficos).

Cada campo de um assunto tem `kind`: `dimension` e `date` dividem o gráfico, `number` entra nas contas e `id` só serve para contagem distinta. São opcionais `unit` (`R$` ou `min`), `ordered: true`, para categorias com ordem natural, como hora, e `additive: false`, para números que não faz sentido somar, como nota.

- Todo problema traz a consulta que o encontra e a quantidade de linhas. O teste executa a consulta e compara.
- Defeito que não está na lista é erro. Ao criar uma regra nova no gerador, acrescente a verificação em `SOUND`, em `tests/bases.test.ts`.
- Tudo é inventado: sem sobrenome, e-mail, telefone, documento ou nome de empresa.
- O limite é de 10 mil linhas e 1 MB por base.

## Desafios de SQL

Ficam em `src/content/desafios-sql/<base>.yaml`, do nível mais simples ao mais avançado:

```yaml
- id: loja-pedidos-por-status      # único e definitivo, começa pelo id da base
  title: Como os pedidos terminam
  level: 1                         # 1, 2 ou 3
  ask: Quantos pedidos há em cada status?
  columns: [status, pedidos]       # as colunas da solução, nesta ordem
  hints:                           # de uma a três, da mais leve à mais direta
    - Uma linha por status pede `GROUP BY status`.
  solution: |
    SELECT status, COUNT(*) AS pedidos
    FROM pedidos
    GROUP BY status;
  why: O `GROUP BY` junta as linhas de mesmo status, e o `COUNT(*)` conta quantas há em cada grupo.
```

Dois campos são opcionais:

- `order: [2]` cobra a ordem das linhas pela segunda coluna. Empates são aceitos em qualquer ordem. Sem ele, a ordem não importa.
- `decimals: 2` aceita o valor arredondado para duas casas ou sem arredondar.

A correção compara resultados, então o enunciado precisa ter **uma resposta só**. Diga o que fazer com repetidos, vazios e datas trocadas, quais status contam e, se pedir "o maior de cada", confira se não há empate. O teste executa toda solução na própria correção, mas não percebe um enunciado ambíguo. Ajuda acrescentar outro caminho certo em `OTHER` e um engano comum em `WRONG`, em `tests/sql.test.ts`.

## Desafios de gráficos

Ficam em `src/content/desafios-graficos/<base>.yaml`, do nível mais simples ao mais avançado:

```yaml
- id: loja-analise-maior-loja   # único e definitivo, começa por <base>-analise-
  title: A loja que mais fatura
  level: 1   # 1, 2 ou 3
  subject: vendas   # assunto em que a exploração começa
  ask: Considerando só pedidos **concluídos**, qual loja teve a maior receita em 2024 e 2025?
  hint: Divida a soma da receita por loja e filtre o status.
  options:   # três ou quatro, só uma com `correct`
    - text: Loja Virtual
      correct: true
      why: A Loja Virtual somou R$ 108.264, à frente da Loja Pinheiros, com R$ 99.566. Barras em ordem de tamanho respondem a esse tipo de pergunta em um olhar.
    - text: Loja Pinheiros
      why: Ela é a maior entre as lojas físicas, com R$ 99.566, mas não na rede inteira. Confira se algum canal ficou de fora do seu gráfico.
    - text: Loja Boa Vista
      why: A Loja Boa Vista ficou em terceiro, com R$ 66.292. Ordene pela receita e veja quem está antes dela.
  chart: {title: Receita de pedidos concluídos, type: bar, by: loja, measure: {op: sum, field: receita}, filters: [{field: status, values: [concluído]}]}
  facts:   # todo número citado, com a consulta que o prova
    - {show: R$ 108.264, sql: "SELECT sum(receita) FROM dados WHERE status = 'concluído' AND loja = 'Loja Virtual'"}
    - {show: R$ 99.566, sql: "SELECT sum(receita) FROM dados WHERE status = 'concluído' AND loja = 'Loja Pinheiros'"}
    - {show: R$ 66.292, sql: "SELECT sum(receita) FROM dados WHERE status = 'concluído' AND loja = 'Loja Boa Vista'"}
```

Em `facts`, `dados` é o assunto do desafio. O teste executa cada consulta, compara com o texto e recusa número citado sem prova. Ele não percebe se **outra** opção também seria defensável, então diga no enunciado o período, o status e a conta que valem.

## Desafios de Python

Ficam em `src/content/desafios-python/<base>.yaml`, do nível mais simples ao mais avançado:

```yaml
- id: hospital-python-leitos-por-andar   # único e definitivo, começa por <base>-python-
  title: Leitos em cada andar
  level: 1                               # 1, 2 ou 3
  ask: Quantos leitos há em cada andar?
  tables: [setores]                      # tabelas que a primeira célula já abre
  answer: table                          # number, text, list ou table
  columns: [andar, leitos]               # só em tabela, nesta ordem
  hints:                                 # de uma a três, da mais leve à mais direta
    - Um andar pode ter vários setores. Agrupe por `andar`.
    - Escolha a coluna `leitos` depois do `groupby` e some com `.sum()`.
  solution: |
    import pandas as pd

    setores = pd.read_csv("setores.csv")
    resposta = setores.groupby("andar")["leitos"].sum().reset_index()
  why: O `groupby` separa as linhas por andar, e o `.sum()` junta cada grupo em um número. O `reset_index` devolve o andar à condição de coluna.
```

A solução precisa funcionar sozinha, do `import` em diante, e guardar o resultado em `resposta`. Dois campos são opcionais:

- `order` cobra a ordem: `true` em lista, ou as colunas que a definem em tabela, como `[2]`. Empates são aceitos em qualquer ordem.
- `decimals: 2` aceita o valor arredondado para duas casas ou sem arredondar.

A correção aceita formas diferentes do mesmo resultado. Uma tabela pode vir com as primeiras colunas no índice, como dicionário ou como lista de registros. Uma lista pode ser tupla, conjunto ou coluna do pandas. Número guardado como texto não passa.

O enunciado precisa ter **uma resposta só**. Confira nos dados se não há empate e se quem esquece o filtro erra mesmo. Todo desafio leva outro caminho certo em `OTHER` e um engano comum em `WRONG`, em `tests/python-challenge.test.ts`.

## Missões de Git

Ficam em `src/content/missoes-git/`, um arquivo por nível:

```yaml
- id: git-primeiro-commit   # único e definitivo, começa por git-
  title: O primeiro envio
  level: 1   # 1, 2 ou 3
  ask: |
    Você acabou de entrar na equipe de dados, e o projeto ainda não está no seu computador.

    Copie o repositório `https://github.exemplo/loja/vendas.git`. No `README.md`, troque `a definir` por `equipe de dados`. Depois guarde a mudança em um commit e envie.
  start:
    cloned: false   # só quando a missão começa pelo clone
    message: Começa o projeto de vendas
    files:
      README.md: |
        # Vendas

        Relatório semanal da loja.
        Responsável: a definir
      receita.sql: |
        SELECT loja, SUM(valor) AS receita
        FROM pedidos
        GROUP BY loja;
  goals:   # conferidos no repositório, não nos comandos
    - text: O seu histórico tem o README com o responsável
      when: [{is: file, at: main, path: README.md, has: ['Responsável: equipe de dados'], lacks: [a definir]}]
    - text: O remoto recebeu o seu commit
      when:
        - {is: file, at: origin/main, path: README.md, has: ['Responsável: equipe de dados']}
        - {is: sync, branch: main}
  hints:   # de uma a três
    - O primeiro passo é o `git clone`, seguido do endereço.
    - Editar o arquivo não basta. O caminho é preparar com `git add`, gravar com `git commit -m` e enviar com `git push`.
  solution:   # o teste executa cada passo
    - {do: 'git clone https://github.exemplo/loja/vendas.git', why: Traz os arquivos e todo o histórico.}
    - {do: {edit: README.md, find: a definir, to: equipe de dados}, why: 'A mudança existe só na pasta. O `git status` já a mostra.'}
    - {do: git add README.md, why: Escolhe o que entra na próxima fotografia.}
    - {do: 'git commit -m "Define o responsável pelo relatório"', why: Grava no histórico do seu computador.}
    - {do: git push, why: Envia o commit para o remoto.}
  why: Um commit fica só no seu computador até o `git push`. É por isso que os dois comandos são separados. Dá para fazer vários commits e enviar tudo de uma vez.
```

**Passos** valem em `solution` e em `start.before`, que prepara a situação inicial. Além de um comando em texto, um passo pode ser `edit` (com `find` e `to`), `write` (com `text`), `delete`, `colleague` (o que um colega envia), `open` (abrir pull request) ou `merge` (juntar o de número indicado). `answer` responde à pergunta da missão.

**Condições** dos objetivos:

| `is` | Cumprida quando |
|---|---|
| `file` | o arquivo existe em `at` com todos os trechos de `has` e nenhum de `lacks` |
| `absent` | o arquivo não existe em `at` |
| `commit` | há em `at` um commit da pessoa que mexeu só nos arquivos de `only` |
| `clean` | não há mudança pendente nem conflito |
| `sync` | a branch local e a do remoto estão no mesmo commit |
| `pull` | há um pull request `open` ou `merged` |
| `answer` | a pergunta foi respondida certo |

`at` é `pasta`, uma branch local, `origin/<branch>` ou `pull`, a branch do pull request. Para o remoto, vale o que está nele de fato, mesmo sem `fetch`.

Dois campos são opcionais. `review` é o colega que segura o merge até as condições de `until`, e `question`, uma decisão que o Git não mostra. `start.protected` lista as branches que só mudam por pull request.

O teste executa toda solução, exige que ela cumpra todos os objetivos e que o começo não cumpra todos. Ele não percebe se um objetivo recusa **outro caminho certo**: confira o estado final, nunca a mensagem do commit, e resolva a missão de um segundo jeito antes de publicar.

## Cargos e assuntos de entrevista

Em `src/content/entrevista/`. Um cargo novo não exige mudar nenhuma tela.

`assuntos.yaml` lista o que uma vaga pode pedir:

```yaml
- id: orquestracao
  title: Orquestração
  description: Agendar tarefas, tratar falhas e reprocessar.
  terms: [Airflow, orquestração, Dagster]   # palavras procuradas na descrição da vaga
  needs: [pipelines]                        # assuntos que são base deste
  lessons: [engenharia-orquestracao]
```

- `terms` não diferencia maiúsculas nem acentos e só encontra palavras inteiras. Inclua singular, plural e o nome em inglês. O mesmo termo não pode estar em dois assuntos.
- `practice` é opcional e liga o assunto a um treino: `sql`, `python`, `graficos` ou `git`.
- `summary` é obrigatório quando não há lição e bem-vindo quando a lição cobre só uma parte. Diga nele que não substitui a prática.

`cargos.yaml` dá o peso de cada assunto em Júnior, Pleno e Sênior: 3 é central, 2 é importante, 1 é complementar e 0 não vem marcado.

```yaml
- id: analista-bi
  title: Analista de BI
  description: Transforma dados em indicadores e painéis para as áreas de negócio.
  weights:
    sql: [3, 3, 3]
    excel: [2, 1, 0]
```

Baseie os pesos em descrições reais de vagas e registre as fontes. Os ids de cargo e de assunto são definitivos, porque as vagas salvas apontam para eles.

## Perguntas de entrevista

Em `src/content/entrevista/perguntas/`. O esquema está em `src/domain/simulation.ts`.

| Arquivo | Conteúdo |
|---|---|
| `conversa.yaml` | perguntas sobre experiências, sem assunto |
| `conceitos.yaml` | perguntas de um assunto, para qualquer cargo que o peça |
| `conceitos-bi.yaml` | perguntas de conceito só para Analista de BI |
| `conceitos-analytics.yaml` | perguntas de conceito só para Engenharia de Analytics |
| `casos.yaml` | problemas em duas a quatro etapas |
| `pratica.yaml` | perguntas feitas depois do desafio, ao menos três por ambiente. Acrescente sempre no fim |

```yaml
- id: sql-exemplo-de-pergunta
  round: conceitos
  topic: sql
  seniorities: [pleno, senior]
  ask: Uma pergunta como quem entrevista faria.
  hint: Um caminho para pensar, sem a resposta.
  minutes: 2
  points:
    - Disse algo que a própria pessoa consegue verificar
    - Citou um exemplo
    - text: Comentou o custo da escolha
      from: senior
  example: Uma resposta possível, falada em primeira pessoa.
  slips:
    - Um erro comum e por que ele atrapalha
```

- Para três simulações seguidas sem repetir, cada cargo e senioridade precisa de 9 perguntas de conversa, 12 de conceito e 3 casos. O teste verifica.
- Sem `roles`, a pergunta serve a todos os cargos.
- Cada ponto começa com um verbo no passado e descreve algo observável. Nada de "demonstrou domínio".
- `from` marca o ponto esperado só a partir daquela senioridade. Para as outras, ele aparece como extra.
- `then` é a continuação, com os mesmos campos.
- Em caso, `info` traz um fato novo na etapa. A primeira etapa pede o que a pessoa perguntaria.
- O exemplo usa pessoas, empresas e números fictícios. Nunca atribua a pergunta a uma empresa real.
- Confira o que depende de uma ferramenta na documentação oficial e anote a fonte e a data no início do arquivo.

## Explicar antes de cobrar

Escreva para quem está vendo o assunto pela primeira vez. Se a pergunta usa um termo, sigla ou comando, a explicação precisa ter apresentado **antes**, na mesma lição ou em uma anterior da mesma trilha. Isso vale também para as alternativas erradas, para as variações e para a triagem. Não conte com outra trilha: cada uma pode ser a primeira.

A lista `TERMS`, em `tests/content.test.ts`, guarda os termos de cada trilha, e o teste falha se um deles aparecer numa pergunta sem ter aparecido na explicação. Ao criar uma lição, acrescente os dela. O teste vê se o termo **apareceu**, não se ficou claro: peça para alguém de fora ler.

## Escrever bem

- Uma ideia por passo. Comece pela situação, depois dê o nome.
- A opção errada deve ser um engano real, não uma piada. É dela que vem o aprendizado.
- O `why` explica o motivo, sem repetir a resposta.
- Cada pergunta deve ter uma só resposta defensável. Se depende do produto ou da versão, diga qual.
- Evite que a certa seja sempre a opção mais longa.

## Cuidados com o YAML

- Texto com `: `, `#`, ou que comece com `[`, `{`, `*`, `%` ou aspas precisa de aspas simples em volta.
- `NULL`, `true` e números usados como texto também: `'NULL'`, `'10'`.
- **Nunca mude nem reaproveite um `id` publicado.** O progresso das pessoas aponta para ele. Mudou muito o exercício? Crie um id novo.
