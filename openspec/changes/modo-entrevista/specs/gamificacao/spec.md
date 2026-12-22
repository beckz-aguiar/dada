# Spec Delta

## ADDED Requirements

### Requirement: XP de entrevista
O sistema SHALL conceder XP pela primeira simulação completa concluída no dia, com valor que não depende do resultado, e SHALL NOT gastar energia em entrevistas.

#### Scenario: Primeira do dia
- **WHEN** a pessoa conclui uma simulação completa com vários pontos a reforçar
- **THEN** recebe o mesmo XP que receberia com todos os pontos firmes

#### Scenario: Segunda do dia
- **WHEN** conclui outra simulação no mesmo dia
- **THEN** não recebe XP
- **AND** o relatório e o registro funcionam normalmente

#### Scenario: Desafio usado na entrevista
- **WHEN** a pessoa resolve na simulação um desafio de treino ainda não resolvido
- **THEN** ele continua não resolvido na lista de treinos, com o XP disponível

#### Scenario: Sem energia
- **WHEN** a energia da pessoa acabou
- **THEN** a simulação continua liberada
