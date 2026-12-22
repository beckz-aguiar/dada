# treino-de-graficos Specification

## Purpose

Permitir que a pessoa explore dados com gráficos e painéis, pratique escolhas de BI e chegue a conclusões de negócio.

## Requirements

### Requirement: Montar um gráfico
O sistema SHALL criar gráficos de barras, linha, dispersão, tabela e indicador a partir de um assunto da base, uma dimensão, uma medida e filtros.

#### Scenario: Receita por mês
- **WHEN** a pessoa escolhe data por mês, soma da receita e linha
- **THEN** o gráfico aparece com os valores por mês em ordem de data

#### Scenario: Trocar o tipo
- **WHEN** a pessoa muda de barras para tabela
- **THEN** campos, medida e filtros escolhidos permanecem

#### Scenario: Combinação sem sentido
- **WHEN** a escolha não permite montar o gráfico, como dispersão sem duas medidas
- **THEN** a tela diz o que falta, sem mostrar um gráfico vazio

### Requirement: Medidas
O sistema SHALL oferecer soma, média, mediana, contagem, contagem distinta, mínimo, máximo e razão entre duas somas.

#### Scenario: Taxa agrupada
- **WHEN** a pessoa cria a razão entre compras e visitas por loja
- **THEN** cada loja mostra o total de compras dividido pelo total de visitas
- **AND** o total geral usa a mesma regra, e não a média das taxas

### Requirement: Orientação sobre o gráfico
O sistema SHALL comentar escolhas que dificultam a leitura e SHALL explicar o motivo, sem impedir a escolha.

#### Scenario: Linha sem ordem
- **WHEN** a pessoa usa linha para comparar categorias sem ordem
- **THEN** a tela explica por que barras seriam mais claras
- **AND** mantém o gráfico escolhido

### Requirement: Painel
O sistema SHALL reunir até seis gráficos em um painel com título e filtro comum, e SHALL guardar o painel.

#### Scenario: Filtro comum
- **WHEN** a pessoa filtra o painel por uma região
- **THEN** todos os gráficos passam a mostrar essa região

#### Scenario: Reabrir o programa
- **WHEN** a pessoa salva um painel, fecha e abre o Dada
- **THEN** o painel aparece como estava

### Requirement: Desafios de análise
O sistema SHALL propor perguntas de negócio respondidas com a exploração dos dados e SHALL corrigir a conclusão, com explicação.

#### Scenario: Concluir a análise
- **WHEN** a pessoa escolhe a conclusão correta de um desafio
- **THEN** vê a explicação e um gráfico que a sustenta

#### Scenario: Conclusão equivocada
- **WHEN** a pessoa escolhe uma conclusão baseada na média das taxas
- **THEN** a explicação mostra o engano e permite tentar de novo

### Requirement: Leitura acessível
O sistema SHALL permitir montar gráficos só com o teclado e SHALL oferecer os valores de qualquer gráfico em tabela.

#### Scenario: Usar leitor de tela
- **WHEN** a pessoa pede os dados de um gráfico
- **THEN** encontra os mesmos valores em uma tabela
