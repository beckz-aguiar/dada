# revisao-espacada Specification

## Purpose

Trazer cada conteúdo de volta perto do momento em que seria esquecido, para manter ativos os conceitos já aprendidos.

## Requirements

### Requirement: Agenda de exercícios
O sistema SHALL agendar a revisão de todo exercício respondido em lição concluída e SHALL trazer antes os que foram errados.

#### Scenario: Erro volta antes
- **WHEN** dois exercícios são respondidos no mesmo momento, um certo e um errado
- **THEN** a próxima revisão do errado ocorre antes da do certo

### Requirement: Revisão do dia
O sistema SHALL reunir numa sessão os exercícios vencidos de todas as trilhas, limitada a 15 por vez.

#### Scenario: Nada vencido
- **WHEN** não há exercício vencido
- **THEN** o sistema informa quando será a próxima revisão e oferece treino livre do que já foi visto

### Requirement: Autoavaliação de cartões
O sistema SHALL oferecer quatro avaliações por cartão e SHALL mostrar o intervalo que cada uma produz.

#### Scenario: Avaliar como difícil
- **WHEN** a pessoa vira um cartão e escolhe uma avaliação
- **THEN** o cartão é reagendado no intervalo mostrado
