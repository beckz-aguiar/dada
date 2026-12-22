# cartoes-de-estudo Specification

## Purpose

Permitir que a pessoa monte o próprio material de memorização, com aparência e organização que façam sentido para ela.

## Requirements

### Requirement: Gerenciar baralhos e cartões
O sistema SHALL permitir criar, editar e excluir baralhos e cartões, com frente, verso, dica, cor e símbolo.

#### Scenario: Personalizar um cartão
- **WHEN** a pessoa altera cor e símbolo
- **THEN** a prévia muda na hora e o cartão salvo mantém a aparência

#### Scenario: Excluir baralho com cartões
- **WHEN** a pessoa exclui um baralho que tem cartões
- **THEN** o sistema informa quantos serão perdidos e pede confirmação

### Requirement: Estudar um baralho
O sistema SHALL apresentar os cartões vencidos do baralho e SHALL permitir estudar todos mesmo sem vencimento.

#### Scenario: Estudar com teclado
- **WHEN** a pessoa pressiona espaço e depois uma tecla de 1 a 4
- **THEN** o cartão vira e é avaliado
