# Spec Delta

## MODIFIED Requirements

### Requirement: Objetivo de estudo
O sistema SHALL perguntar o objetivo da pessoa, como opção que pode ser ignorada, e SHALL permitir mudá-lo no Perfil. Um item pendente no plano do dia SHALL ter prioridade na sugestão de Hoje.

#### Scenario: Escolher um objetivo
- **WHEN** a pessoa sem lições concluídas escolhe "Engenharia de dados"
- **THEN** Hoje sugere a primeira trilha indicada para esse objetivo

#### Scenario: Não escolher
- **WHEN** a pessoa pula a pergunta
- **THEN** Hoje mantém a sugestão padrão

#### Scenario: Já existe trilha em andamento
- **WHEN** a pessoa muda o objetivo com uma trilha em andamento
- **THEN** Hoje continua sugerindo a trilha em andamento
- **AND** o objetivo passa a valer quando não houver nenhuma

#### Scenario: Há plano para hoje
- **WHEN** o plano do dia tem um item pendente
- **THEN** a sugestão principal de Hoje é esse item
