# Spec Delta

## MODIFIED Requirements

### Requirement: Registro do tempo de estudo
O sistema SHALL somar o tempo em lições, explicações, desafios, revisões, treinos, entrevistas, estudo de cartões e edição de mapas, separado por dia no fuso local e por trilha ou atividade.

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

#### Scenario: Treinar para uma entrevista
- **WHEN** a pessoa passa quinze minutos ativos em uma simulação
- **THEN** o dia recebe quinze minutos em "Entrevistas"

#### Scenario: Responder em voz alta
- **WHEN** a pessoa responde em voz alta, com a janela em foco e sem tocar no teclado ou no mouse
- **THEN** o tempo é contado até o limite de pausa automática, como nas outras atividades

### Requirement: Calendário de atividade
O sistema SHALL mostrar um calendário com os dias ativos, em que dia ativo é aquele com ao menos uma lição, desafio, revisão, sessão de variações, simulação de entrevista ou sessão de cartões concluída.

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

#### Scenario: Simulação concluída
- **WHEN** a pessoa conclui uma simulação completa ou uma rodada
- **THEN** o dia conta como ativo

#### Scenario: Só preencher a vaga
- **WHEN** a pessoa apenas cadastra uma vaga ou escreve uma história
- **THEN** o dia não conta como ativo
