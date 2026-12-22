# bases-de-treino Specification

## Purpose

Oferecer dados fictícios e realistas para praticar com segurança, inclusive com os problemas de qualidade que aparecem no trabalho.

## Requirements

### Requirement: Bases fictícias
O sistema SHALL oferecer as bases Loja, Streaming e Hospital, com tabelas relacionadas, disponíveis sem internet e iguais para todas as pessoas.

#### Scenario: Escolher uma base
- **WHEN** a pessoa abre um ambiente de treino
- **THEN** vê as três bases, com o contexto do negócio e as tabelas de cada uma

#### Scenario: Dados inventados
- **WHEN** a pessoa consulta uma base
- **THEN** a tela informa que os dados são fictícios
- **AND** nenhuma linha se refere a pessoa ou empresa real

### Requirement: Dicionário de dados
O sistema SHALL mostrar, para cada tabela, o significado de uma linha, as colunas, os tipos, as chaves e os relacionamentos.

#### Scenario: Consultar uma coluna
- **WHEN** a pessoa abre uma tabela no dicionário
- **THEN** vê a descrição de cada coluna e algumas linhas de exemplo

### Requirement: Problemas de qualidade conhecidos
O sistema SHALL incluir em cada base problemas propositais, como duplicidade, ausência e formato inconsistente, e SHALL permitir conferir a lista deles.

#### Scenario: Conferir os problemas
- **WHEN** a pessoa pede para ver os problemas da base
- **THEN** o sistema avisa que a lista revela respostas e só a mostra depois da confirmação

### Requirement: Base sempre recuperável
O sistema SHALL trabalhar em uma cópia da base, compartilhada com nenhum outro ambiente, e SHALL permitir restaurar o estado original.

#### Scenario: Apagar uma tabela
- **WHEN** a pessoa apaga uma tabela durante o treino e aciona "Restaurar base"
- **THEN** a tabela volta ao estado original
- **AND** consultas salvas, progresso e outros dados não mudam
