# trilhas-e-licoes Specification

## Purpose

Organizar o estudo em trilhas de lições curtas, com exercícios variados e progresso claro do primeiro ao último passo.

## Requirements

### Requirement: Catálogo de trilhas
O sistema SHALL oferecer trilhas que cubram de engenharia de dados a machine learning, incluindo ferramentas, e SHALL mostrar o progresso de cada uma.

#### Scenario: Escolher uma trilha
- **WHEN** a pessoa abre a tela de trilhas
- **THEN** vê todas as trilhas com descrição e lições concluídas sobre o total
- **AND** pode começar qualquer trilha sem ter concluído outra

### Requirement: Desbloqueio em sequência
O sistema SHALL liberar uma lição quando a anterior da mesma trilha for concluída, e SHALL permitir liberar tudo nos ajustes.

#### Scenario: Concluir libera a próxima
- **WHEN** a pessoa conclui a primeira lição de uma trilha
- **THEN** a segunda lição fica disponível

#### Scenario: Liberar tudo
- **WHEN** a pessoa ativa "Liberar todas as lições"
- **THEN** qualquer lição pode ser aberta

### Requirement: Formatos de exercício
O sistema SHALL suportar escolha única, múltipla escolha, ordenação, associação de pares, lacunas, localizar o erro e classificação em grupos.

#### Scenario: Resposta corrigida na hora
- **WHEN** a pessoa verifica uma resposta
- **THEN** vê se acertou e a explicação do porquê

### Requirement: Erro volta na mesma sessão
O sistema SHALL recolocar no fim da sessão todo exercício errado, até que seja acertado.

#### Scenario: Acertar na segunda tentativa
- **WHEN** a pessoa erra um exercício e o acerta quando ele volta
- **THEN** a sessão pode ser concluída
- **AND** a precisão considera apenas a primeira tentativa

### Requirement: Desafio da trilha
O sistema SHALL oferecer um desafio com exercícios misturados da trilha quando todas as lições dela forem concluídas.

#### Scenario: Abrir o desafio
- **WHEN** todas as lições da trilha estão concluídas
- **THEN** o desafio fica disponível com exercícios de todas as lições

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
