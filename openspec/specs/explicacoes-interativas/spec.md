# explicacoes-interativas Specification

## Purpose

Ensinar o conceito antes de perguntar, com visuais que a pessoa manipula para enxergar causa e efeito.

## Requirements

### Requirement: Explicação em cada lição
Toda lição SHALL começar por uma explicação em passos curtos, com pelo menos um visual interativo, e SHALL permitir ir direto aos exercícios.

#### Scenario: Pular a explicação
- **WHEN** a pessoa já conhece o assunto e escolhe ir aos exercícios
- **THEN** a prática começa sem perda de XP

### Requirement: Visuais manipuláveis
O sistema SHALL responder imediatamente à manipulação de um visual e SHALL descrever em texto o que mudou.

#### Scenario: Mudar o tipo de JOIN
- **WHEN** a pessoa troca INNER por LEFT no visual de JOIN
- **THEN** as linhas do resultado mudam
- **AND** um texto explica quais linhas entraram

### Requirement: Consulta posterior
O sistema SHALL permitir reabrir a explicação de qualquer lição liberada sem iniciar exercícios.

#### Scenario: Buscar um conceito
- **WHEN** a pessoa procura um termo na biblioteca de conceitos
- **THEN** vê as lições que tratam dele e abre a explicação

### Requirement: Guardar conceito como cartão
O sistema SHALL permitir transformar o conceito-chave de um passo em cartão de estudo.

#### Scenario: Salvar o conceito
- **WHEN** a pessoa escolhe guardar um conceito
- **THEN** um cartão é criado no baralho daquela trilha, sem duplicar
