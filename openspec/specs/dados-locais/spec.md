# dados-locais Specification

## Purpose

Guardar tudo na máquina da pessoa, com proteção contra perda e liberdade para levar os dados embora.

## Requirements

### Requirement: Uso sem internet
O sistema MUST funcionar por completo sem internet e MUST NOT enviar dados para fora da máquina.

#### Scenario: Computador desconectado
- **WHEN** o programa é aberto sem rede
- **THEN** todas as funções estão disponíveis

### Requirement: Gravação segura
O sistema SHALL gravar de forma atômica, manter a versão anterior e recuperar-se dela se o arquivo atual estiver corrompido.

#### Scenario: Arquivo corrompido
- **WHEN** o arquivo de dados não pode ser lido
- **THEN** o sistema abre a versão anterior e preserva o arquivo com problema

### Requirement: Exportar e importar
O sistema SHALL exportar todos os dados para um arquivo e SHALL validar um arquivo antes de importá-lo.

#### Scenario: Importar arquivo inválido
- **WHEN** a pessoa escolhe um arquivo que não é uma cópia do Dada
- **THEN** o sistema explica o problema e mantém os dados atuais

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

#### Scenario: Cópia não pode ser criada
- **WHEN** não é possível gravar a cópia do arquivo original
- **THEN** o sistema avisa e não substitui o arquivo original

#### Scenario: Restaurar uma cópia antiga
- **WHEN** a pessoa restaura uma cópia exportada na versão 0.1, 0.2, 0.3 ou 0.4
- **THEN** ela é aceita e convertida
