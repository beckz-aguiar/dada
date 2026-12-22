# identidade-e-tema Specification

## Purpose

Dar ao programa uma identidade única e reconhecível, confortável de usar em ambiente claro ou escuro.

## Requirements

### Requirement: Marca
O sistema SHALL usar o nome Dada, sem acento, e SHALL mostrar o logotipo na barra principal, na versão adequada ao tema.

#### Scenario: Logotipo no tema escuro
- **WHEN** o tema escuro está ativo
- **THEN** o logotipo aparece em branco com o ponto lavanda

### Requirement: Escolha de tema
O sistema SHALL oferecer tema claro, escuro ou igual ao do sistema, e SHALL lembrar a escolha.

#### Scenario: Trocar pela barra
- **WHEN** a pessoa aciona o botão de tema na barra
- **THEN** o programa alterna entre claro e escuro na hora
- **AND** abre no mesmo tema na próxima vez

#### Scenario: Seguir o sistema
- **WHEN** a pessoa escolhe "Do sistema" nos ajustes
- **THEN** o programa acompanha o tema do Windows

### Requirement: Navegação principal
O sistema SHALL mostrar as seções numa barra superior, com a atual destacada, e SHALL dar acesso à busca e ao perfil. Todas as seções SHALL ficar visíveis e acionáveis em qualquer largura de janela permitida.

#### Scenario: Buscar de qualquer seção
- **WHEN** a pessoa aciona a busca na barra
- **THEN** a biblioteca abre com o campo de busca pronto para digitar

#### Scenario: Janela na largura mínima
- **WHEN** a janela está na menor largura permitida
- **THEN** todas as seções, a busca, o tema e o perfil aparecem inteiros, sem sobreposição
