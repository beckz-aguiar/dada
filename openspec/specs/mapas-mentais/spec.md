# mapas-mentais Specification

## Purpose

Dar um espaço visual para relacionar conceitos, começando do zero ou a partir do conteúdo de uma trilha.

## Requirements

### Requirement: Editar mapa
O sistema SHALL permitir criar, mover, conectar, colorir, anotar e excluir ideias, salvando automaticamente.

#### Scenario: Reabrir mapa
- **WHEN** a pessoa edita um mapa, fecha o programa e abre de novo
- **THEN** encontra as ideias, posições e ligações como deixou

#### Scenario: Desfazer exclusão
- **WHEN** a pessoa exclui uma ideia e escolhe desfazer
- **THEN** a ideia e suas ligações voltam

### Requirement: Gerar a partir de trilha
O sistema SHALL gerar um mapa editável com as lições e os conceitos de uma trilha e, quando ela tiver níveis, um mapa por nível.

#### Scenario: Gerar mapa de SQL
- **WHEN** a pessoa gera um mapa de uma trilha sem níveis
- **THEN** o mapa traz a trilha no centro, as lições em volta e os conceitos ligados a elas

#### Scenario: Gerar mapa de um nível
- **WHEN** a pessoa gera o mapa do nível Básico de Fundamentos
- **THEN** o mapa traz só as lições e os conceitos desse nível
- **AND** o nome do mapa identifica a trilha e o nível

### Requirement: Virar cartão
O sistema SHALL permitir criar um cartão a partir de uma ideia que tenha anotação.

#### Scenario: Ideia com anotação
- **WHEN** a pessoa escolhe criar cartão de uma ideia anotada
- **THEN** o título vira a frente e a anotação vira o verso
