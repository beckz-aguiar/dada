# tour-inicial Specification

## Purpose

Apresentar as ferramentas do Dada a quem chega e indicar um ponto de partida, sem atrasar quem prefere explorar por conta própria.

## Requirements

### Requirement: Tour no primeiro uso
O sistema SHALL abrir, no primeiro uso, um tour de até sete passos que apresente trilhas, exercícios, cartões, mapas, biblioteca e evolução.

#### Scenario: Primeira abertura
- **WHEN** o programa abre sem dados anteriores
- **THEN** o tour começa sobre a tela Hoje

#### Scenario: Próximas aberturas
- **WHEN** a pessoa já terminou ou pulou o tour
- **THEN** ele não abre sozinho de novo

#### Scenario: Fechar no meio
- **WHEN** o programa é fechado antes de a pessoa terminar ou pular o tour
- **THEN** o tour é oferecido na próxima abertura

#### Scenario: Quem já usava o Dada
- **WHEN** a pessoa atualiza o programa e já tem progresso
- **THEN** o tour não abre sozinho
- **AND** fica disponível no Perfil

### Requirement: Controle do tour
O sistema SHALL permitir avançar, voltar e pular em qualquer passo, com mouse ou teclado, e SHALL permitir rever o tour pelo Perfil.

#### Scenario: Pular
- **WHEN** a pessoa aciona "Pular" ou a tecla Esc
- **THEN** o tour fecha e o programa fica pronto para uso

#### Scenario: Rever
- **WHEN** a pessoa aciona "Rever tour" no Perfil
- **THEN** o tour recomeça sem alterar progresso, nome ou objetivo já salvos

#### Scenario: Usar só o teclado
- **WHEN** o tour está aberto
- **THEN** o foco permanece nele até fechar
- **AND** o passo atual é anunciado por leitor de tela

### Requirement: Objetivo de estudo
O sistema SHALL perguntar o objetivo da pessoa, como opção que pode ser ignorada, e SHALL permitir mudá-lo no Perfil.

#### Scenario: Escolher um objetivo
- **WHEN** a pessoa sem lições concluídas escolhe "Engenharia de dados"
- **THEN** Hoje sugere a primeira trilha indicada para esse objetivo

#### Scenario: Não escolher
- **WHEN** a pessoa pula a pergunta
- **THEN** Hoje mantém a sugestão padrão

#### Scenario: Já existe trilha em andamento
- **WHEN** a pessoa muda o objetivo com uma trilha em andamento
- **THEN** Hoje continua sugerindo a trilha em andamento
- **AND** o objetivo passa a valer quando não houver nenhuma

### Requirement: Objetivo não restringe
O sistema MUST manter todas as trilhas disponíveis, qualquer que seja o objetivo escolhido.

#### Scenario: Estudar fora do objetivo
- **WHEN** a pessoa com objetivo "Análise e BI" abre a trilha de Machine learning
- **THEN** pode começá-la normalmente
