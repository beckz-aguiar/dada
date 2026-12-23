# Spec Delta

## MODIFIED Requirements

### Requirement: Atualização do formato dos dados
O sistema SHALL converter dados válidos de uma versão anterior do Dada sem perder progresso, cartões, mapas ou ajustes, e SHALL guardar antes uma cópia do arquivo original.

#### Scenario: Atualizar da 0.1
- **WHEN** a pessoa abre a nova versão com dados da 0.1
- **THEN** encontra XP, sequência, lições, revisões, cartões, mapas e ajustes como estavam
- **AND** a pasta de dados contém uma cópia do arquivo da 0.1

#### Scenario: Atualizar da 0.2
- **WHEN** a pessoa abre a nova versão com dados da 0.2
- **THEN** encontra também tempo de estudo, favoritas e objetivo como estavam
- **AND** a pasta de dados contém uma cópia do arquivo da 0.2

#### Scenario: Atualizar da 0.3
- **WHEN** a pessoa abre a nova versão com dados da 0.3
- **THEN** encontra também treinos, desafios resolvidos, consultas e painéis como estavam
- **AND** as lições abertas nas trilhas iniciadas e as trilhas concluídas continuam assim
- **AND** a pasta de dados contém uma cópia do arquivo da 0.3

#### Scenario: Atualizar da 0.4
- **WHEN** a pessoa abre a nova versão com dados da 0.4
- **THEN** encontra também pontos de partida, lições dispensadas e lições abertas como estavam
- **AND** a pasta de dados contém uma cópia do arquivo da 0.4

#### Scenario: Atualizar da 0.5
- **WHEN** a pessoa abre a nova versão com dados da 0.5
- **THEN** encontra também o repositório de Git e os notebooks como estavam
- **AND** a pasta de dados contém uma cópia do arquivo da 0.5

#### Scenario: Cópia não pode ser criada
- **WHEN** não é possível gravar a cópia do arquivo original
- **THEN** o sistema avisa e não substitui o arquivo original

#### Scenario: Restaurar uma cópia antiga
- **WHEN** a pessoa restaura uma cópia exportada na versão 0.1, 0.2, 0.3, 0.4 ou 0.5
- **THEN** ela é aceita e convertida

## ADDED Requirements

### Requirement: Dados de entrevista no computador
O sistema SHALL guardar vagas, respostas, histórias e relatórios somente no computador da pessoa e SHALL avisar que eles fazem parte da cópia exportada.

#### Scenario: Exportar com vagas
- **WHEN** a pessoa exporta os dados e há vagas ou histórias
- **THEN** a tela avisa que a cópia inclui esses textos e permite deixá-los de fora

#### Scenario: Importar uma cópia sem entrevistas
- **WHEN** a pessoa importa uma cópia da qual eles ficaram de fora
- **THEN** a tela avisa, antes de confirmar, que as vagas e histórias atuais serão substituídas
