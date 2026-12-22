# Spec Delta

## ADDED Requirements

### Requirement: Filtro por situação
O sistema SHALL permitir filtrar as trilhas em Todas, Em andamento, Favoritas e Concluídas, com a quantidade em cada uma, e SHALL começar em Todas.

#### Scenario: Ver em andamento
- **WHEN** a pessoa escolhe "Em andamento"
- **THEN** vê só as trilhas com alguma lição concluída e alguma pendente
- **AND** a estudada mais recentemente vem primeiro

#### Scenario: Concluir a última lição
- **WHEN** a pessoa conclui a última lição pendente de uma trilha
- **THEN** ela passa de "Em andamento" para "Concluídas", mesmo sem o desafio

#### Scenario: Filtro vazio
- **WHEN** nenhuma trilha atende ao filtro escolhido
- **THEN** a tela explica como uma trilha chega ali

### Requirement: Trilhas favoritas
O sistema SHALL permitir marcar e desmarcar qualquer trilha como favorita e SHALL lembrar a escolha.

#### Scenario: Favoritar sem ter começado
- **WHEN** a pessoa marca como favorita uma trilha que nunca abriu
- **THEN** ela aparece em "Favoritas"
- **AND** continua lá depois de fechar e abrir o programa
