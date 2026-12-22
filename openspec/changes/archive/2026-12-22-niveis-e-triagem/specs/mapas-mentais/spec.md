# Spec Delta

## MODIFIED Requirements

### Requirement: Gerar a partir de trilha
O sistema SHALL gerar um mapa editável com as lições e os conceitos de uma trilha e, quando ela tiver níveis, um mapa por nível.

#### Scenario: Gerar mapa de SQL
- **WHEN** a pessoa gera um mapa de uma trilha sem níveis
- **THEN** o mapa traz a trilha no centro, as lições em volta e os conceitos ligados a elas

#### Scenario: Gerar mapa de um nível
- **WHEN** a pessoa gera o mapa do nível Básico de Fundamentos
- **THEN** o mapa traz só as lições e os conceitos desse nível
- **AND** o nome do mapa identifica a trilha e o nível
