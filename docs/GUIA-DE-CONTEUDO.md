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
    title: O desenho do pipeline
    summary: DAG, tarefa e dependência.
    steps: []              # dois ou mais
    exercises: []          # cinco ou mais, com três formatos ou mais
```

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
