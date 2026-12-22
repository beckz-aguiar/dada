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
