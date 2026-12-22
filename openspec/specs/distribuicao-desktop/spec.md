# distribuicao-desktop Specification

## Purpose

Entregar o programa pronto para uso no Windows, instalado ou portátil, com a janela isolada do sistema.

## Requirements

### Requirement: Dois formatos
O processo de build SHALL gerar um instalador e um executável portátil para Windows x64.

#### Scenario: Instalar sem administrador
- **WHEN** a pessoa executa o instalador
- **THEN** o programa é instalado para o usuário atual, com atalhos

### Requirement: Dados do portátil
A versão portátil SHALL gravar os dados numa pasta ao lado do executável e SHALL usar a pasta do usuário quando não puder escrever ali.

#### Scenario: Levar no pen drive
- **WHEN** a pessoa copia o executável e a pasta de dados para outro computador
- **THEN** encontra o mesmo progresso

### Requirement: Janela isolada
A interface MUST NOT ter acesso direto ao Node.js e o sistema MUST bloquear navegação para fora do aplicativo.

#### Scenario: Link externo
- **WHEN** a interface tenta abrir outro endereço na janela
- **THEN** a navegação é bloqueada
