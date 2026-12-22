# Spec Delta

## MODIFIED Requirements

### Requirement: Tour no primeiro uso
O sistema SHALL abrir, no primeiro uso, um tour de até sete passos que apresente trilhas, treinos, cartões, mapas, biblioteca e evolução.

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
