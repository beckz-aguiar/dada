# Design

## Context

Motivação em `proposal.md`. O que condiciona a solução, no código da 0.3:

- `isUnlocked` libera uma lição pela posição: a primeira, a já feita ou a que vem depois de uma feita. Acrescentar uma lição no meio fecharia a seguinte para quem ainda não a fez.
- `trailDone` compara lições feitas com o total. Acrescentar lições tiraria a trilha de "Concluídas" e fecharia o desafio.
- `nextTrail` e a lição sugerida em Hoje procuram a primeira pendente, o que faria a pessoa voltar para o Iniciante.
- Conceitos aprendidos e evolução vêm de `lessons[id].firstAt`. Marcar uma dispensada ali falsearia a evolução.
- O desafio usa quatro exercícios por lição: com oito lições, seriam 32.
- "Nível" já é usado para XP e para os desafios de SQL e de gráficos.
- O teste `TERMS` exige que cada termo apareça na trilha antes de ser cobrado.

Esta mudança parte da revisão de conteúdo do commit `d57ebac`, que precisa entrar na `main` antes.

## Goals / Non-Goals

**Goals:**
- Poder acrescentar lições a uma trilha publicada, agora e no futuro, sem fechar nada para quem já a estuda.
- Triagem e níveis definidos em YAML, sem mudar componente ao chegar a outra trilha.

**Non-Goals:**
- Modelo estatístico de conhecimento. A regra precisa caber em uma frase na tela.

## Decisions

### Nível é um campo da lição
`lessonSchema` ganha `level`, opcional: `iniciante`, `basico`, `intermediario` ou `avancado`. O teste exige que todas as lições da trilha tenham o campo ou nenhuma, e que a ordem nunca volte a um nível anterior. Alternativa descartada: um agrupamento acima das lições no YAML, que mudaria o formato das dez trilhas.

Na tela, os níveis aparecem pelo nome ("Básico"), nunca por número, para não se confundir com o nível de XP.

### Distribuição das lições
Em **negrito**, as novas. Os títulos podem mudar na escrita.

| Nível | Fundamentos | SQL | Python |
|---|---|---|---|
| Iniciante | **O que é um dado**; **De onde os dados vêm** | **A primeira consulta**; **Filtrar e ordenar** | **Primeiras linhas**; **Decidir e repetir** |
| Básico | Dado tem forma; **Métrica e granularidade** | A ordem que o banco lê; Juntando tabelas | Guardando valores; Perguntas ao DataFrame |
| Intermediário | Operar ou analisar; Dado em que se confia | Resumir e ranquear; **Consultas em etapas (CTE)** | Limpeza sem mágica; **Remodelar tabelas e datas** |
| Avançado | **Lote ou fluxo**; **Escolher uma arquitetura** | **Janelas que comparam**; **Por que a consulta demora** | **Dados que não cabem na memória**; **Código em que se confia** |

As lições atuais mantêm a ordem entre si. As explicações de base que a revisão acrescentou a elas passam para as lições iniciantes, e a antiga fica com uma retomada de uma ou duas frases, porque alguém pode começar por ela.

### Regra da triagem
Cada lição dos três primeiros níveis tem duas perguntas próprias, em `src/content/triagem/<trilha>.yaml`, no formato de escolha única, com três erradas. "Não sei" é acrescentado pela tela. O último nível não tem perguntas: quem acerta tudo começa nele.

A triagem percorre um nível por vez. Uma lição está firme com as duas respostas certas. No fim do nível, se alguma não está firme, a primeira delas é o ponto sugerido. Assim, quem começa do zero responde quatro perguntas, e o máximo é 12. Chutar as duas de uma lição dá certo uma vez em 16.

Alternativas descartadas: uma pergunta por lição, em que o chute acerta uma em quatro; ordem aleatória com pontuação, difícil de explicar; reaproveitar exercícios, que entregaria respostas da lição.

A regra é uma função pura em `src/domain/placement.ts`, que recebe perguntas e respostas e devolve a próxima pergunta ou o resultado. A ordem das opções usa o sorteio recebido por parâmetro.

### Triagem não contraria "explicar antes de cobrar"
A triagem pergunta antes de explicar, mas não cobra: não há certo ou errado na hora, custo nem registro de erro. O princípio 2 recebe uma frase com essa diferença. As perguntas só usam termos ensinados na própria lição ou em anteriores, verificado por `TERMS`.

### Dados
Esquema 4, com três campos novos:

| Campo | Conteúdo |
|---|---|
| `placements` | por trilha: lição de partida, data e origem (triagem, escolha ou início) |
| `opened` | ids de lições que já foram abertas para a pessoa; só cresce |
| `completed` | por trilha: data em que foi concluída pela primeira vez |

- Dispensada é derivada: lição anterior ao ponto de partida e não concluída. Não é gravada à parte, então refazer a triagem basta para mudar.
- Concluir uma lição grava em `opened` a seguinte; definir o ponto de partida grava as anteriores e a própria. Lição anterior à mais adiantada já concluída também abre.
- `completed` é gravado na primeira vez em que tudo está concluído ou dispensado. É ele que mantém a trilha e o desafio quando chegam lições novas.
- As respostas da triagem não são guardadas.

O progresso exibido é o de lições concluídas sobre as não dispensadas. Concluir uma dispensada a devolve à conta dos dois lados.

Alternativa descartada: calcular tudo pela posição, sem gravar. Cada lição acrescentada exigiria uma regra especial.

### Migração
De 3 para 4, a conversão usa uma lista fixa com a ordem das 31 lições da 0.3, porque o catálogo atual já terá outra. Dela saem `opened`, só nas trilhas com alguma lição concluída, e `completed`, com a data da última lição. `placements` começa vazio. As conversões das versões 1 e 2 passam pela 3. A cópia automática cria `dada.v3.json`.

### Telas
- **Página da trilha**: quando não iniciada e sem ponto de partida, um painel acima das lições com "Descobrir por onde começar", "Nunca vi isso" e "Escolher um nível". As lições continuam visíveis abaixo. Depois, a opção vira o botão "Mudar ponto de partida".
- **Triagem**: rota própria, com a moldura da sessão, sem energia nem retorno de acerto. O tempo conta para a trilha, como nas explicações.
- **Resultado**: ponto sugerido, motivo, assuntos firmes, escolha de outro nível e respostas comentadas.
- **Mapa gerado**: hoje põe lições dos dois lados, uma linha por conceito. Com oito lições, a altura mais que dobra. O mapa abre ajustado à janela, então a legibilidade precisa ser conferida em imagem; se não ficar legível, gerar por nível.

### Desafio
Até 16 exercícios divididos entre as lições: quatro por lição com até quatro, como hoje, e dois com oito.

## Risks / Trade-offs

- [Conteúdo é a maior parte do trabalho, e o teste não mede clareza] → entrega por trilha, com Fundamentos completa e lida pela pessoa responsável antes das outras duas.
- [Uma resposta errada por distração sugere um ponto muito anterior] → a tela mostra o que motivou a sugestão, e escolher outro nível leva um clique.
- [Dispensar quase tudo deixa a trilha "concluída" com duas lições] → aceito: as dispensadas aparecem ao lado, e XP, lições e conceitos só vêm do que foi estudado.
- [Três trilhas com níveis e sete sem] → a tela não anuncia níveis onde não existem; o roadmap registra a expansão.
- [Quem concluiu Fundamentos, SQL ou Python pode não notar as novidades] → indicação de lições novas no cartão da trilha.
- [Encurtar explicações antigas pode tirar um termo cobrado ali] → coberto por `TERMS`, que considera a ordem da trilha.
- [Abrir dados novos na 0.3] → o arquivo é isolado, sem ser apagado, e o guia explica a volta.

## Migration Plan

1. Aprovar a revisão de conteúdo na `main`.
2. Publicar a 0.4.0. A conversão acontece na primeira abertura.
3. Para voltar: fechar o Dada, guardar o `dada.json` atual e renomear `dada.v3.json` para `dada.json`.
