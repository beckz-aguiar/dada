# niveis-e-triagem Specification

## Purpose

Permitir que cada pessoa comece uma trilha no ponto que faz sentido para ela, com base no que já sabe daquele assunto e sem perder a liberdade de escolher.

## Requirements

### Requirement: Níveis da trilha
O sistema SHALL agrupar as lições de uma trilha com níveis em Iniciante, Básico, Intermediário e Avançado, nessa ordem, e SHALL mostrar o progresso de cada nível.

#### Scenario: Ver os níveis
- **WHEN** a pessoa abre a trilha de SQL
- **THEN** vê as lições separadas por nível, com as concluídas sobre o total de cada um

#### Scenario: Trilha ainda sem níveis
- **WHEN** a pessoa abre uma trilha que ainda não foi dividida em níveis
- **THEN** vê a lista de lições sem nomes de nível
- **AND** não recebe oferta de triagem

### Requirement: Oferta de triagem
O sistema SHALL oferecer, ao abrir uma trilha com níveis ainda não iniciada, a triagem, o começo pelo início e a escolha direta de um nível, e MUST NOT exigir nenhuma delas para mostrar a trilha.

#### Scenario: Nunca viu o assunto
- **WHEN** a pessoa escolhe "Nunca vi isso"
- **THEN** a primeira lição é indicada como ponto de partida
- **AND** a oferta não aparece de novo ao abrir a trilha

#### Scenario: Escolher sem responder
- **WHEN** a pessoa escolhe começar pelo nível Intermediário sem fazer a triagem
- **THEN** a primeira lição desse nível passa a ser o ponto de partida

#### Scenario: Ignorar a oferta
- **WHEN** a pessoa abre a primeira lição sem responder à oferta
- **THEN** a lição começa normalmente

#### Scenario: Trilha já iniciada
- **WHEN** a pessoa abre uma trilha em que já concluiu alguma lição
- **THEN** a oferta não ocupa a tela
- **AND** a triagem continua acessível pela página da trilha

### Requirement: Perguntas da triagem
O sistema SHALL fazer no máximo 12 perguntas, do nível mais simples ao mais avançado, com a opção "Não sei" em todas, e SHALL encerrar ao fim do primeiro nível em que alguma resposta não estiver certa.

#### Scenario: Não conhecer a base
- **WHEN** a pessoa responde "Não sei" a uma pergunta do nível Iniciante
- **THEN** a triagem termina ao fim das perguntas desse nível

#### Scenario: Responder sem julgamento a cada passo
- **WHEN** a pessoa responde a uma pergunta
- **THEN** a próxima aparece sem indicar acerto ou erro

#### Scenario: Sair no meio
- **WHEN** a pessoa sai antes do fim
- **THEN** nada é registrado como resultado
- **AND** a triagem pode ser feita de novo

#### Scenario: Usar só o teclado
- **WHEN** a pessoa responde usando apenas o teclado
- **THEN** consegue ir da primeira pergunta à escolha do ponto de partida

### Requirement: Ponto de partida sugerido
O sistema SHALL sugerir como ponto de partida a primeira lição em que alguma resposta não esteve certa ou, se todas estiverem certas, o último nível da trilha, e SHALL explicar o motivo.

#### Scenario: Dúvida em uma lição do Básico
- **WHEN** a pessoa acerta todo o nível Iniciante e a primeira lição do Básico, mas erra uma pergunta da segunda
- **THEN** a segunda lição do Básico é sugerida
- **AND** a tela mostra quais assuntos já estão firmes e qual motivou a sugestão

#### Scenario: Acertar tudo
- **WHEN** a pessoa acerta todas as perguntas
- **THEN** a primeira lição do último nível é sugerida
- **AND** esse nível não é dispensado

#### Scenario: Conferir as respostas
- **WHEN** a pessoa pede para ver as respostas no resultado
- **THEN** vê cada pergunta respondida, a resposta certa e o porquê

### Requirement: Escolha da pessoa
O sistema SHALL permitir aceitar a sugestão, escolher outro nível, mudar o ponto de partida depois e refazer a triagem quando quiser.

#### Scenario: Preferir começar antes
- **WHEN** a sugestão é o Intermediário e a pessoa escolhe o Iniciante
- **THEN** a trilha começa na primeira lição, sem pedir confirmação

#### Scenario: Refazer com resultado diferente
- **WHEN** a pessoa refaz a triagem e aceita um ponto de partida anterior ao atual
- **THEN** as lições a partir dele deixam de ser dispensadas
- **AND** nenhuma lição concluída ou aberta volta a ficar bloqueada

### Requirement: Lições dispensadas
O sistema SHALL manter abertas as lições anteriores ao ponto de partida, SHALL marcá-las como dispensadas com texto e ícone, e MUST NOT contá-las como lições concluídas nem os conceitos delas como aprendidos.

#### Scenario: Começar no Intermediário
- **WHEN** a pessoa define o Intermediário como ponto de partida
- **THEN** as lições do Iniciante e do Básico aparecem como dispensadas e podem ser abertas
- **AND** o total de lições concluídas não muda

#### Scenario: Estudar uma dispensada
- **WHEN** a pessoa conclui uma lição dispensada
- **THEN** ela passa a contar como concluída, com XP e conceitos como qualquer outra

### Requirement: Triagem sem custo
O sistema MUST NOT gastar energia, conceder XP, marcar dia ativo nem alterar a agenda de revisão por causa da triagem.

#### Scenario: Errar na triagem
- **WHEN** a pessoa erra perguntas da triagem
- **THEN** energia, XP, sequência e revisões permanecem iguais

#### Scenario: Sem energia
- **WHEN** a pessoa está sem energia
- **THEN** ainda pode fazer a triagem

### Requirement: Perguntas próprias da triagem
O sistema SHALL usar na triagem perguntas que não se repetem nos exercícios nem nas variações da trilha.

#### Scenario: Estudar depois da triagem
- **WHEN** a pessoa faz a triagem e depois a lição sugerida
- **THEN** nenhum exercício da lição é uma pergunta já vista na triagem
