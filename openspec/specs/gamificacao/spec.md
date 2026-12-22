# gamificacao Specification

## Purpose

Sustentar o hábito diário com recompensas visíveis, sem punir o erro nem bloquear quem quer estudar.

## Requirements

### Requirement: XP e nível
O sistema SHALL conceder XP ao concluir lições, revisões e desafios, com bônus por precisão, e SHALL derivar o nível do XP total.

#### Scenario: Lição perfeita
- **WHEN** a pessoa conclui uma lição sem errar na primeira tentativa
- **THEN** recebe o XP base mais o bônus máximo

### Requirement: Sequência de dias
O sistema SHALL contar dias seguidos com atividade no fuso local e SHALL proteger um dia perdido quando houver um protetor disponível.

#### Scenario: Estudar em dias seguidos
- **WHEN** a pessoa estuda ontem e hoje
- **THEN** a sequência aumenta em um

#### Scenario: Faltar um dia com protetor
- **WHEN** a pessoa falta um dia e tem um protetor
- **THEN** a sequência continua e o protetor é gasto

### Requirement: Energia
O sistema SHALL gastar uma unidade de energia por erro em lição nova, SHALL recuperá-la com o tempo ou com revisão, e SHALL permitir desligar esse mecanismo.

#### Scenario: Energia acaba durante a lição
- **WHEN** a energia chega a zero no meio de uma lição
- **THEN** a pessoa pode terminar a lição atual
- **AND** só precisa recuperar energia para começar outra lição nova

#### Scenario: Revisar recupera
- **WHEN** a pessoa conclui uma revisão
- **THEN** recupera uma unidade de energia

### Requirement: Meta diária e conquistas
O sistema SHALL mostrar o progresso da meta diária de XP e SHALL registrar conquistas ao atingir marcos.

#### Scenario: Primeira lição
- **WHEN** a pessoa conclui a primeira lição
- **THEN** a conquista correspondente é registrada uma única vez

### Requirement: XP de treinos
O sistema SHALL conceder XP por sessão de variações, até um limite diário, e por desafio de treino resolvido pela primeira vez sem ver a solução antes.

#### Scenario: Limite diário de variações
- **WHEN** a pessoa já recebeu no dia o máximo de XP por variações e conclui outra sessão
- **THEN** a sessão não dá XP, e a tela informa que o limite volta no dia seguinte
- **AND** o treino continua liberado e conta como atividade

#### Scenario: Repetir um desafio
- **WHEN** a pessoa resolve de novo um desafio de SQL
- **THEN** não recebe XP
- **AND** o dia conta como ativo

#### Scenario: Errar no treino
- **WHEN** a pessoa erra uma variação ou um desafio
- **THEN** não perde XP nem energia
