# Spec Delta

## ADDED Requirements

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
