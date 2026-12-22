# Spec Delta

## Purpose

Ajudar a pessoa a distribuir na semana as trilhas que deseja estudar, com uma sugestão que faça sentido e que ela possa mudar livremente.

## ADDED Requirements

### Requirement: Preferências do plano
O sistema SHALL permitir escolher as trilhas do plano, os dias da semana e o tempo por dia, e SHALL lembrar essas escolhas.

#### Scenario: Criar o primeiro plano
- **WHEN** a pessoa abre o plano pela primeira vez
- **THEN** encontra já marcadas as trilhas em andamento e as favoritas ou, se não houver, as primeiras do seu objetivo
- **AND** pode mudar qualquer escolha antes de criar

#### Scenario: Nada escolhido
- **WHEN** a pessoa desmarca todas as trilhas ou todos os dias
- **THEN** o sistema informa o que falta e não cria o plano

#### Scenario: Não usar o plano
- **WHEN** a pessoa nunca cria um plano
- **THEN** o restante do programa funciona como antes

### Requirement: Sugestão da semana
O sistema SHALL distribuir lições, revisões e desafios somente nos dias escolhidos e a partir de hoje, dentro do tempo de cada dia, com no máximo duas lições novas por dia.

#### Scenario: Criar no meio da semana
- **WHEN** a pessoa cria o plano na quinta-feira
- **THEN** a semana atual recebe itens apenas de quinta em diante

#### Scenario: Tempo curto
- **WHEN** um item sozinho ultrapassa o tempo escolhido para o dia
- **THEN** o dia recebe apenas esse item

#### Scenario: Sobra tempo
- **WHEN** o limite de duas lições novas é atingido e ainda há tempo no dia
- **THEN** o restante fica livre, e a tela explica o limite

### Requirement: Intercalar trilhas
O sistema SHALL usar até três trilhas por semana e SHALL evitar a mesma trilha em dias de estudo seguidos quando houver alternativa.

#### Scenario: Três trilhas em cinco dias
- **WHEN** a pessoa escolhe três trilhas com lições suficientes, cinco dias e tempo para uma lição por dia
- **THEN** nenhum dia repete a trilha do dia anterior

#### Scenario: Mais de três escolhidas
- **WHEN** a pessoa escolhe cinco trilhas
- **THEN** três entram na semana
- **AND** as outras aparecem como próximas, com o motivo

#### Scenario: Uma só trilha
- **WHEN** a pessoa escolhe apenas uma trilha
- **THEN** o plano é criado normalmente com ela

### Requirement: Base antes do avançado
O sistema SHALL respeitar a ordem das lições dentro de cada trilha e SHALL dar prioridade às trilhas que são base de outras também escolhidas.

#### Scenario: Base entre as escolhidas
- **WHEN** a pessoa escolhe Engenharia de dados e SQL sem ter começado nenhuma
- **THEN** a primeira lição de SQL aparece antes da primeira de Engenharia de dados

#### Scenario: Base fora das escolhidas
- **WHEN** a pessoa escolhe Engenharia de dados, não escolhe SQL e ainda não concluiu SQL
- **THEN** o sistema informa que SQL ajuda antes e oferece incluí-la
- **AND** mantém o plano como está se ela não quiser

### Requirement: Revisão reservada
O sistema SHALL reservar, antes de lições novas, tempo para os exercícios que estarão vencidos no dia, usando no máximo metade do tempo quando houver lição nova a fazer.

#### Scenario: Exercícios vencidos na quarta
- **WHEN** há exercícios que vencem até quarta-feira, um dia de estudo
- **THEN** a quarta-feira tem um item de revisão antes da lição nova

#### Scenario: Nada a revisar
- **WHEN** nenhum exercício estará vencido no dia
- **THEN** o plano não inclui revisão nesse dia

### Requirement: Motivo de cada item
O sistema SHALL mostrar, em cada item sugerido, a duração aproximada e o motivo da escolha.

#### Scenario: Ver o motivo
- **WHEN** a pessoa olha um item da semana sugerida
- **THEN** lê um motivo como "Base para Engenharia de dados" ou "Põe em prática o que você viu em BI"

### Requirement: Duração aproximada
O sistema SHALL estimar a duração das lições pelo tamanho do conteúdo e SHALL ajustá-la ao ritmo da pessoa depois de três lições com tempo registrado.

#### Scenario: Ritmo mais lento
- **WHEN** a pessoa levou nas lições concluídas o dobro do tempo estimado
- **THEN** as próximas sugestões consideram lições mais longas

#### Scenario: Sem tempo suficiente registrado
- **WHEN** a pessoa tem menos de três lições com tempo registrado
- **THEN** o sistema usa a estimativa pelo conteúdo

### Requirement: Ajustar a semana
O sistema SHALL permitir mover, trocar, acrescentar e remover itens, com mouse e com teclado, e SHALL manter o que foi ajustado ao refazer a sugestão.

#### Scenario: Mover pelo teclado
- **WHEN** a pessoa usa "Mover para" em um item e escolhe sexta-feira
- **THEN** o item passa para sexta-feira e a mudança é anunciada

#### Scenario: Refazer a sugestão
- **WHEN** a pessoa moveu um item e aciona "Refazer sugestão"
- **THEN** o item movido e os já concluídos permanecem no lugar
- **AND** o restante da semana é redistribuído

#### Scenario: Passar do tempo do dia
- **WHEN** um ajuste ultrapassa o tempo escolhido para o dia
- **THEN** a mudança é aceita e o novo total aparece, sem alerta

#### Scenario: Inverter a ordem de uma trilha
- **WHEN** um ajuste coloca uma lição antes de outra que a libera
- **THEN** a mudança é aceita com o aviso de que ela só abre depois da anterior

### Requirement: Dia reservado para uma trilha
O sistema SHALL permitir reservar um dia da semana para uma trilha, nesta e nas próximas semanas.

#### Scenario: Sexta de Power BI
- **WHEN** a pessoa reserva as sextas para Power BI
- **THEN** as lições novas sugeridas para sexta são de Power BI enquanto houver lição pendente
- **AND** as revisões do dia continuam podendo aparecer

### Requirement: Semana nova
O sistema SHALL preparar a sugestão de uma semana nova com as mesmas preferências na primeira abertura dela, sem alterar semanas anteriores.

#### Scenario: Abrir na segunda-feira
- **WHEN** a pessoa abre o Dada em uma semana nova com um plano ativo
- **THEN** a semana já está sugerida e pode ser ajustada

#### Scenario: Parar o plano
- **WHEN** a pessoa desativa o plano
- **THEN** nenhuma semana nova é preparada
- **AND** o progresso de estudo não muda

### Requirement: Item concluído
O sistema SHALL marcar o item como feito quando a atividade correspondente for concluída, mesmo que em outro dia ou iniciada fora do plano.

#### Scenario: Fazer antes da hora
- **WHEN** a pessoa conclui na terça a lição planejada para quinta
- **THEN** o item de quinta aparece como feito

#### Scenario: Revisar
- **WHEN** a pessoa conclui uma revisão de exercícios em um dia com revisão planejada
- **THEN** o item de revisão desse dia aparece como feito

### Requirement: Dia perdido sem punição
O sistema SHALL oferecer a redistribuição dos itens não feitos em dias anteriores da semana e MUST NOT tratá-los como atraso ou alterar sequência, energia ou XP.

#### Scenario: Redistribuir
- **WHEN** itens de segunda não foram feitos e a pessoa aceita redistribuir na quarta
- **THEN** eles entram nos dias de estudo restantes, na ordem correta
- **AND** o que não couber fica para a sugestão da próxima semana

#### Scenario: Recusar
- **WHEN** a pessoa dispensa a redistribuição
- **THEN** a semana fica como está e a oferta não se repete por esses itens

### Requirement: Plano em Hoje
O sistema SHALL mostrar em Hoje os itens do dia, com situação e duração, e SHALL permitir iniciar cada um dali.

#### Scenario: Dia com itens
- **WHEN** há dois itens planejados e um já foi feito
- **THEN** Hoje mostra os dois e oferece começar o pendente

#### Scenario: Dia sem itens
- **WHEN** o plano está ativo e o dia não tem itens
- **THEN** Hoje informa que o dia está livre, sem sugerir que falta algo

### Requirement: Fim do conteúdo disponível
O sistema SHALL avisar quando as trilhas escolhidas não tiverem lições novas para preencher a semana e SHALL sugerir outras.

#### Scenario: Trilhas concluídas
- **WHEN** todas as lições das trilhas escolhidas estão concluídas
- **THEN** a semana traz apenas revisões e desafios pendentes
- **AND** o sistema oferece incluir trilhas ainda não concluídas
