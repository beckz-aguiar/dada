# treino-de-python Specification

## Purpose

Dar à pessoa um notebook para escrever Python de verdade, analisar as bases fictícias e testar o que aprendeu, sem instalar nada nem usar internet.

## Requirements

### Requirement: Notebook com células
O sistema SHALL oferecer notebooks com células de código e de texto, que podem ser criadas, movidas, editadas e removidas com mouse ou teclado.

#### Scenario: Executar pelo teclado
- **WHEN** a pessoa escreve código em uma célula e aciona Ctrl+Enter
- **THEN** o resultado aparece abaixo da célula

#### Scenario: Aproveitar a célula anterior
- **WHEN** uma célula cria uma variável e a seguinte a usa
- **THEN** a segunda célula encontra o valor

#### Scenario: Ordem de execução
- **WHEN** a pessoa executa células fora da ordem
- **THEN** cada célula mostra o número da execução
- **AND** é possível reiniciar e executar tudo de cima para baixo

#### Scenario: Desfazer remoção
- **WHEN** a pessoa remove uma célula por engano
- **THEN** pode desfazer a remoção enquanto o notebook está aberto

### Requirement: Bases prontas no notebook
O sistema SHALL disponibilizar cada tabela da base escolhida como arquivo CSV e SHALL mostrar o dicionário ao lado.

#### Scenario: Ler uma tabela
- **WHEN** a pessoa executa `pd.read_csv("pedidos.csv")` na base Loja
- **THEN** recebe a tabela de pedidos, com os mesmos problemas de qualidade da base

#### Scenario: Alterar um arquivo
- **WHEN** a pessoa sobrescreve um CSV e depois reinicia o notebook
- **THEN** o arquivo volta ao conteúdo original

### Requirement: Resultados legíveis
O sistema SHALL mostrar textos, valores, tabelas e gráficos produzidos pela célula e SHALL limitar resultados muito grandes, informando o total.

#### Scenario: Tabela grande
- **WHEN** a última linha da célula devolve uma tabela com dez mil linhas
- **THEN** a tela mostra uma parte e informa a quantidade de linhas e colunas

#### Scenario: Gráfico
- **WHEN** a célula desenha um gráfico com o matplotlib
- **THEN** a imagem aparece abaixo da célula, legível nos temas claro e escuro
- **AND** o título e os nomes dos eixos ficam disponíveis para leitor de tela

#### Scenario: Texto sem fim
- **WHEN** a célula imprime milhares de linhas
- **THEN** a tela mostra o começo e avisa que o restante foi cortado

### Requirement: Erros de Python compreensíveis
O sistema SHALL explicar em português os erros mais comuns, apontar a linha da célula e manter a mensagem original visível.

#### Scenario: Coluna inexistente
- **WHEN** o código usa uma coluna que não existe na tabela
- **THEN** a mensagem diz qual é a coluna e sugere conferir os nomes

#### Scenario: Biblioteca ausente
- **WHEN** o código importa uma biblioteca que não acompanha o Dada
- **THEN** a mensagem informa quais estão disponíveis e que não é possível instalar outras

### Requirement: Execução interrompida
O sistema SHALL permitir parar uma célula e SHALL interrompê-la após trinta segundos, sem travar o restante do programa nem perder o código escrito.

#### Scenario: Laço sem fim
- **WHEN** a pessoa executa um laço que nunca termina
- **THEN** a execução é interrompida com uma explicação
- **AND** a pessoa é avisada de que as variáveis se perderam e pode executar de novo as células anteriores

### Requirement: Abertura acompanhada
O sistema SHALL mostrar que o Python está sendo preparado e SHALL permitir ler e escrever no notebook enquanto isso.

#### Scenario: Primeira célula
- **WHEN** a pessoa executa uma célula antes de o Python estar pronto
- **THEN** a célula aguarda e roda assim que possível, sem novo clique
- **AND** o tempo de preparo não conta no limite de trinta segundos

### Requirement: Código isolado
O código do notebook MUST NOT acessar a internet, os arquivos do computador nem os dados salvos do Dada.

#### Scenario: Tentar usar a rede
- **WHEN** o código tenta baixar uma página
- **THEN** a tentativa falha e nenhum pedido sai do computador

#### Scenario: Procurar arquivos
- **WHEN** o código lista os arquivos disponíveis
- **THEN** encontra as tabelas da base e os arquivos do próprio Python, e nenhum arquivo da pessoa

### Requirement: Notebooks guardados
O sistema SHALL guardar o código e os textos dos notebooks, com nome e base, e SHALL informar que os resultados são refeitos ao executar.

#### Scenario: Reabrir o programa
- **WHEN** a pessoa escreve em um notebook, fecha e abre o Dada
- **THEN** encontra as células na mesma ordem
- **AND** vê que precisa executá-las para ter os resultados

#### Scenario: Excluir um notebook
- **WHEN** a pessoa exclui um notebook
- **THEN** o sistema pede confirmação antes de apagar

### Requirement: Desafios de Python
O sistema SHALL oferecer cinco desafios por base, em três níveis, corrigidos pelo resultado e não pelo texto do código.

#### Scenario: Outro caminho
- **WHEN** a pessoa obtém o resultado pedido com um laço, e a solução usa pandas
- **THEN** a resposta é aceita

#### Scenario: Resultado diferente
- **WHEN** o resultado não confere
- **THEN** o sistema aponta a diferença, como tipo, linhas, colunas ou valores, sem mostrar a solução

#### Scenario: Depende de célula anterior
- **WHEN** a resposta só funciona por causa de uma variável que já não é criada no código
- **THEN** a correção, feita do zero, mostra o erro e explica o motivo

#### Scenario: Ver a solução antes de resolver
- **WHEN** a pessoa pede a solução sem ter resolvido
- **THEN** o sistema a mostra, comentada, e avisa que o desafio não dará XP

### Requirement: Versões informadas
O sistema SHALL informar as versões de Python, pandas, NumPy e matplotlib e SHALL avisar que o resultado pode mudar em outras versões.

#### Scenario: Conferir a versão
- **WHEN** a pessoa abre as informações do notebook
- **THEN** vê as versões em uso e as bibliotecas disponíveis
