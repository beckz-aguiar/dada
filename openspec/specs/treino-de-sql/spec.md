# treino-de-sql Specification

## Purpose

Dar à pessoa um lugar para escrever SQL de verdade, explorar dados e testar o que aprendeu, sem instalar banco nem usar internet.

## Requirements

### Requirement: Consulta livre
O sistema SHALL executar comandos SQL escritos pela pessoa sobre a base escolhida e SHALL mostrar o resultado em tabela, com quantidade de linhas e duração.

#### Scenario: Executar pelo teclado
- **WHEN** a pessoa escreve uma consulta e aciona Ctrl+Enter
- **THEN** o resultado aparece sem fechar o editor

#### Scenario: Resultado grande
- **WHEN** a consulta devolve mais de 500 linhas
- **THEN** a tela mostra as primeiras 500 e informa o total

#### Scenario: Comando que altera dados
- **WHEN** a pessoa executa um UPDATE
- **THEN** a alteração vale na cópia de treino até restaurar a base ou sair do ambiente

### Requirement: Erros compreensíveis
O sistema SHALL explicar em português os erros mais comuns, mantendo a mensagem original visível.

#### Scenario: Coluna inexistente
- **WHEN** a consulta cita uma coluna que não existe
- **THEN** a mensagem diz qual é a coluna e sugere conferir o dicionário

### Requirement: Consulta interrompida
O sistema SHALL permitir cancelar uma consulta e SHALL interrompê-la após dez segundos, sem travar o restante do programa.

#### Scenario: Consulta sem fim
- **WHEN** a pessoa executa uma consulta recursiva sem condição de parada
- **THEN** ela é interrompida com uma explicação
- **AND** o texto escrito continua no editor
- **AND** a pessoa é avisada de que a cópia de treino voltou ao estado original

### Requirement: Consultas guardadas
O sistema SHALL guardar as últimas 50 consultas executadas e SHALL permitir salvar consultas com nome.

#### Scenario: Reabrir o programa
- **WHEN** a pessoa salva uma consulta, fecha e abre o Dada
- **THEN** a consulta continua disponível na mesma base

### Requirement: Desafios de SQL
O sistema SHALL oferecer desafios em três níveis por base, corrigidos pelo resultado da consulta e não pelo texto escrito.

#### Scenario: Outro caminho
- **WHEN** a pessoa resolve com subconsulta um desafio cuja solução usa JOIN e o resultado é o mesmo
- **THEN** a resposta é aceita

#### Scenario: Ordem das linhas
- **WHEN** o enunciado não pede ordenação e o resultado traz as linhas certas em outra ordem
- **THEN** a resposta é aceita

#### Scenario: Resultado diferente
- **WHEN** o resultado não confere
- **THEN** o sistema aponta a diferença, como linhas a mais, colunas faltando ou valores divergentes, sem mostrar a solução

### Requirement: Dica e solução
O sistema SHALL oferecer dicas e a solução comentada em cada desafio, sob pedido.

#### Scenario: Ver a solução antes de resolver
- **WHEN** a pessoa pede a solução sem ter resolvido
- **THEN** o sistema a mostra e avisa que o desafio não dará XP
- **AND** o desafio pode ser feito e marcado como praticado

### Requirement: Diferenças de dialeto
O sistema SHALL informar que usa SQLite e SHALL orientar sobre comandos comuns de outros bancos que não funcionam nele.

#### Scenario: Função de outro banco
- **WHEN** a pessoa usa `DATE_TRUNC`
- **THEN** a mensagem indica o caminho equivalente no ambiente
