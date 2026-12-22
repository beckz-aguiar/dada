# Spec Delta

## MODIFIED Requirements

### Requirement: Navegação principal
O sistema SHALL mostrar as seções numa barra superior, com a atual destacada, e SHALL dar acesso à busca e ao perfil. Todas as seções SHALL ficar visíveis e acionáveis em qualquer largura de janela permitida.

#### Scenario: Buscar de qualquer seção
- **WHEN** a pessoa aciona a busca na barra
- **THEN** a biblioteca abre com o campo de busca pronto para digitar

#### Scenario: Janela na largura mínima
- **WHEN** a janela está na menor largura permitida
- **THEN** todas as seções, a busca, o tema e o perfil aparecem inteiros, sem sobreposição
