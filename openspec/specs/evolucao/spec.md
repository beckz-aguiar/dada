# evolucao Specification

## Purpose

Mostrar à pessoa quanto e o que ela estudou ao longo do tempo, para que enxergue a própria evolução sem ser cobrada por pausas.

## Requirements

### Requirement: Registro do tempo de estudo
O sistema SHALL somar o tempo em lições, explicações, desafios, revisões, treinos, estudo de cartões e edição de mapas, separado por dia no fuso local e por trilha ou atividade.

#### Scenario: Estudar uma lição
- **WHEN** a pessoa passa dez minutos ativos em uma lição de SQL
- **THEN** o dia recebe dez minutos de estudo na trilha SQL

#### Scenario: Sair antes de terminar
- **WHEN** a pessoa estuda cinco minutos e sai da lição sem concluir
- **THEN** os cinco minutos continuam contados
- **AND** a lição não é marcada como concluída

#### Scenario: Estudar na virada do dia
- **WHEN** uma sessão começa antes da meia-noite e termina depois
- **THEN** cada dia recebe a sua parte do tempo

#### Scenario: Navegar sem estudar
- **WHEN** a pessoa fica em Hoje, Perfil, Evolução ou nas listas
- **THEN** nenhum tempo de estudo é somado

#### Scenario: Treinar SQL livremente
- **WHEN** a pessoa passa dez minutos ativos no ambiente de SQL
- **THEN** o dia recebe dez minutos em "Treino de SQL", separados da trilha SQL

#### Scenario: Treinar variações de uma trilha
- **WHEN** a pessoa treina variações da trilha de BI
- **THEN** o tempo é somado à trilha de BI

#### Scenario: Treinar Git ou Python livremente
- **WHEN** a pessoa passa dez minutos ativos no treino de Git e cinco no notebook
- **THEN** o dia recebe dez minutos em "Treino de Git" e cinco em "Treino de Python", separados das trilhas

### Requirement: Pausa automática do tempo
O sistema SHALL parar de contar quando a janela perde o foco ou fica três minutos sem interação, e SHALL voltar a contar na próxima interação.

#### Scenario: Trocar de janela
- **WHEN** a pessoa muda para outro programa durante uma lição
- **THEN** o tempo fora do Dada não é contado

#### Scenario: Deixar a lição aberta
- **WHEN** a pessoa deixa uma lição aberta por uma hora sem interagir
- **THEN** no máximo três minutos dessa hora são contados

#### Scenario: Computador suspenso
- **WHEN** o computador é suspenso durante uma lição e volta horas depois
- **THEN** o período suspenso não é contado

### Requirement: Resumo por período
O sistema SHALL mostrar, por dia, semana ou mês, o tempo de estudo, os dias ativos, as lições concluídas pela primeira vez e os conceitos aprendidos, e SHALL permitir percorrer períodos anteriores.

#### Scenario: Ver a semana
- **WHEN** a pessoa escolhe "Semana"
- **THEN** vê os totais de segunda a domingo da semana atual
- **AND** vê a distribuição do tempo por dia

#### Scenario: Voltar um período
- **WHEN** a pessoa volta para o mês anterior
- **THEN** todos os números e listas passam a ser daquele mês

#### Scenario: Período futuro
- **WHEN** o período atual está aberto
- **THEN** a opção de avançar fica indisponível

### Requirement: Conceitos aprendidos no período
O sistema SHALL listar os conceitos das lições concluídas pela primeira vez no período, agrupados por trilha, e SHALL permitir abrir a explicação de cada um.

#### Scenario: Refazer uma lição
- **WHEN** a pessoa refaz neste mês uma lição concluída no mês passado
- **THEN** os conceitos dela continuam contados apenas no mês passado

#### Scenario: Rever um conceito
- **WHEN** a pessoa aciona um conceito da lista
- **THEN** a explicação abre no passo que o apresenta

### Requirement: Calendário de atividade
O sistema SHALL mostrar um calendário com os dias ativos, em que dia ativo é aquele com ao menos uma lição, desafio, revisão, sessão de variações ou sessão de cartões concluída.

#### Scenario: Consultar um dia
- **WHEN** a pessoa seleciona um dia do calendário com mouse ou teclado
- **THEN** o resumo mostra os dados daquele dia

#### Scenario: Dia com tempo e sem conclusão
- **WHEN** um dia tem tempo de estudo, mas nenhuma atividade concluída
- **THEN** o tempo aparece no resumo
- **AND** o dia não conta como ativo nem altera a sequência

#### Scenario: Só consulta livre
- **WHEN** a pessoa apenas executa consultas livres em um dia
- **THEN** o tempo aparece, mas o dia não conta como ativo

#### Scenario: Só treino livre de Git ou Python
- **WHEN** a pessoa apenas usa o repositório livre ou um notebook em um dia, sem concluir missão nem desafio
- **THEN** o tempo aparece, mas o dia não conta como ativo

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

### Requirement: Transparência sobre o que não foi medido
O sistema SHALL distinguir tempo não registrado de tempo zero e SHALL informar desde quando o tempo é contado.

#### Scenario: Período anterior ao registro
- **WHEN** a pessoa vê um mês anterior ao início do registro de tempo
- **THEN** o tempo aparece como "sem registro", e não como zero

#### Scenario: Ainda sem estudo
- **WHEN** a pessoa abre Evolução sem ter concluído nada
- **THEN** vê uma explicação do que aparecerá ali e um atalho para começar

### Requirement: Evolução sem punição
O sistema MUST NOT usar alerta ou linguagem de cobrança para períodos com pouco ou nenhum estudo.

#### Scenario: Semana sem estudo
- **WHEN** a pessoa abre uma semana sem atividade
- **THEN** o texto informa que não houve atividade, em tom neutro
