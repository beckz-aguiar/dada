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

#### Scenario: Trilha com lições dispensadas
- **WHEN** a pessoa dispensou quatro das oito lições de uma trilha e concluiu uma
- **THEN** o progresso mostra uma de quatro lições e informa as quatro dispensadas

### Requirement: Desbloqueio em sequência
O sistema SHALL liberar uma lição quando a anterior da mesma trilha for concluída ou dispensada, e SHALL permitir liberar tudo nos ajustes. O sistema MUST NOT bloquear de novo uma lição que já esteve aberta em uma trilha iniciada.

#### Scenario: Concluir libera a próxima
- **WHEN** a pessoa conclui a primeira lição de uma trilha
- **THEN** a segunda lição fica disponível

#### Scenario: Liberar tudo
- **WHEN** a pessoa ativa "Liberar todas as lições"
- **THEN** qualquer lição pode ser aberta

#### Scenario: Lição nova no meio da trilha
- **WHEN** uma atualização acrescenta uma lição antes de outra que a pessoa já podia abrir
- **THEN** a lição que estava aberta continua aberta
- **AND** a lição nova também pode ser aberta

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
O sistema SHALL oferecer um desafio com até 16 exercícios misturados da trilha, com ao menos um de cada lição concluída ou dispensada, quando a trilha estiver concluída.

#### Scenario: Abrir o desafio
- **WHEN** todas as lições da trilha estão concluídas ou dispensadas
- **THEN** o desafio fica disponível com exercícios de todas as lições

#### Scenario: Desafio já aberto antes da atualização
- **WHEN** a pessoa já tinha concluído a trilha e uma atualização acrescenta lições
- **THEN** o desafio continua disponível, com o melhor resultado preservado
- **AND** traz só exercícios de lições já concluídas ou dispensadas

### Requirement: Filtro por situação
O sistema SHALL permitir filtrar as trilhas em Todas, Em andamento, Favoritas e Concluídas, com a quantidade em cada uma, e SHALL começar em Todas. Uma trilha está concluída quando cada lição foi concluída ou dispensada.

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

### Requirement: Lições novas em trilha concluída
O sistema SHALL manter como concluída a trilha que recebe lições depois de a pessoa terminá-la, e SHALL indicar quantas lições são novas.

#### Scenario: Atualizar com a trilha terminada
- **WHEN** a pessoa concluiu SQL na versão 0.3 e abre a nova versão
- **THEN** SQL continua em "Concluídas", com a indicação de cinco lições novas
- **AND** todas podem ser abertas

### Requirement: Próxima lição
O sistema SHALL sugerir em Hoje a primeira lição pendente depois do ponto em que a pessoa está na trilha e, se não houver, a primeira pendente que não foi dispensada.

#### Scenario: Partir do Intermediário
- **WHEN** a pessoa define o Intermediário como ponto de partida e abre Hoje, com essa trilha sendo a sugerida
- **THEN** a sugestão é a primeira lição do Intermediário

#### Scenario: Lição nova antes do ponto atual
- **WHEN** a pessoa já concluiu a primeira lição do Básico e uma atualização acrescenta lições ao Iniciante
- **THEN** Hoje sugere a lição seguinte do Básico
- **AND** as lições novas do Iniciante só são sugeridas quando não houver outra adiante
