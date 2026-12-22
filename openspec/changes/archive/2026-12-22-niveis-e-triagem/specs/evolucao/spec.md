# Spec Delta

## MODIFIED Requirements

### Requirement: Progresso por trilha
O sistema SHALL mostrar, para cada trilha iniciada, lições concluídas, tempo total registrado, melhor resultado no desafio e última conclusão, e SHALL informar à parte as lições dispensadas.

#### Scenario: Trilha em andamento
- **WHEN** a pessoa concluiu duas de três lições de uma trilha
- **THEN** a trilha aparece com dois de três e com o tempo registrado nela
- **AND** pode ser aberta dali

#### Scenario: Trilha com dispensadas
- **WHEN** a pessoa dispensou quatro das oito lições e concluiu duas
- **THEN** a trilha aparece com duas de quatro lições e quatro dispensadas
- **AND** os conceitos das dispensadas não entram nos conceitos aprendidos
