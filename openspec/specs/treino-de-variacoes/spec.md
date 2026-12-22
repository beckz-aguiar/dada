# treino-de-variacoes Specification

## Purpose

Permitir que a pessoa continue praticando o que aprendeu, com exercícios que mudam, em vez de decorar respostas.

## Requirements

### Requirement: Aba Treinos
O sistema SHALL reunir em "Treinos" a revisão do dia, as variações por trilha e os ambientes de prática, com a revisão em primeiro lugar.

#### Scenario: Há revisão pendente
- **WHEN** há exercícios vencidos
- **THEN** a aba mostra a quantidade, como antes
- **AND** a revisão aparece no topo da tela

### Requirement: Continuar treinando
O sistema SHALL oferecer treino de variações em toda trilha com ao menos uma lição concluída, sem limite de sessões e sem gastar energia.

#### Scenario: Trilha concluída
- **WHEN** a pessoa abre uma trilha com todas as lições concluídas
- **THEN** encontra "Continuar treinando" ao lado do desafio

#### Scenario: Trilha em andamento
- **WHEN** a pessoa concluiu duas de três lições e inicia o treino
- **THEN** recebe exercícios apenas das duas lições concluídas

### Requirement: Exercícios que variam
O sistema SHALL apresentar, a cada sessão, exercícios com valores sorteados ou outra redação, sem repetir o mesmo enunciado dentro da sessão.

#### Scenario: Duas sessões seguidas
- **WHEN** a pessoa faz duas sessões seguidas da mesma trilha
- **THEN** exercícios numéricos do mesmo tipo aparecem com valores diferentes

#### Scenario: Valores sorteados
- **WHEN** um exercício é montado com valores sorteados
- **THEN** existe exatamente uma resposta certa
- **AND** nenhuma opção errada coincide com ela

#### Scenario: Tema conceitual
- **WHEN** o conteúdo não depende de números
- **THEN** a variação usa outra situação ou outra redação escrita para o mesmo conceito

### Requirement: Explicação da variação
O sistema SHALL mostrar, após cada resposta, a explicação com os valores daquele exercício.

#### Scenario: Errar um cálculo
- **WHEN** a pessoa erra uma taxa de conversão com valores sorteados
- **THEN** a explicação mostra a conta com esses valores

### Requirement: Foco nas dificuldades
O sistema SHALL dar mais presença às lições em que a pessoa mais errou, sem deixar as demais de fora.

#### Scenario: Uma lição com mais erros
- **WHEN** a pessoa errou com mais frequência uma das lições concluídas da trilha
- **THEN** essa lição tem mais exercícios na próxima sessão
- **AND** as outras continuam representadas

### Requirement: Variação separada da revisão
O sistema MUST NOT alterar a agenda de revisão dos exercícios das lições com base nas respostas das variações.

#### Scenario: Errar no treino
- **WHEN** a pessoa erra uma variação
- **THEN** ela volta na mesma sessão
- **AND** a agenda de revisão permanece igual
