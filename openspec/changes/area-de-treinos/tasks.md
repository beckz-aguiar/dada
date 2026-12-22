# Tasks

## 1. Dados e aba Treinos

- [ ] 1.1 Criar o esquema 3 e a conversão das versões 1 e 2, verificando com testes que tudo é preservado, que `dada.v2.json` é criado e que cópias antigas são restauradas
- [x] 1.2 Trocar "Exercícios" por "Treinos" na barra, na tela e no tour, verificando em e2e a revisão no topo, os sete passos e a barra de 940 a 1280 px
- [x] 1.3 Atualizar arquitetura e procedimento de retorno no guia, conferindo-o com o portátil 0.2.0

## 2. Variações

- [x] 2.1 Criar o leitor de contas e o sorteio com semente, verificando com testes precedência, funções, casas decimais, divisão por zero e rejeição de texto que não seja conta
- [x] 2.2 Criar o esquema de variações e o teste que monta 200 versões de cada uma e recusa ambiguidade
- [x] 2.3 Escrever as variações da trilha de SQL e apresentá-las à pessoa responsável antes de seguir com as demais
- [x] 2.4 Escrever as variações das outras nove trilhas, com no mínimo três por lição, verificadas pelo teste de conteúdo
- [x] 2.5 Criar a escolha por dificuldade e verificar com testes a presença de todas as lições concluídas, o peso dos erros e a agenda de revisão intacta
- [x] 2.6 Criar "Continuar treinando" na trilha e em Treinos e verificar em e2e trilha concluída, em andamento e não iniciada
- [x] 2.7 Explicar variações no guia de conteúdo e no do usuário, validando os exemplos com o esquema

## 3. Bases de treino

- [x] 3.1 Criar o gerador e as três bases, verificando com testes repetição idêntica, chaves, limites de tamanho e problemas declarados
- [x] 3.2 Escrever dicionários e assuntos para gráficos, verificando com teste que toda coluna está descrita
- [x] 3.3 Criar a tela do dicionário e a lista de problemas com confirmação, verificando em e2e

## 4. Ambiente de SQL

- [ ] 4.1 Incluir o motor em worker e verificar em e2e abertura sem rede, cancelamento, limite de dez segundos e restauração da base
- [ ] 4.2 Criar o editor e a tabela de resultados, verificando em e2e Ctrl+Enter, saída do editor pelo teclado, limite de linhas e os dois temas
- [ ] 4.3 Criar as mensagens em português e verificar com testes os erros comuns e funções de outros bancos
- [ ] 4.4 Guardar histórico e consultas salvas e verificar em e2e após reabrir
- [ ] 4.5 Criar a comparação de resultados e verificar com testes ordem, repetição, tolerância, colunas e nulos
- [ ] 4.6 Escrever 30 desafios, dez por base em três níveis, com dicas e solução, verificando por teste que toda solução passa na própria correção
- [ ] 4.7 Criar a tela de desafios e verificar em e2e acerto por outro caminho, diferença apontada, dica e solução vista
- [ ] 4.8 Descrever o ambiente no guia do usuário e registrar a escolha do motor em `docs/adr/`

## 5. Ambiente de gráficos

- [ ] 5.1 Criar a consulta gerada a partir das escolhas e verificar com testes medidas, razão, datas, filtros e nomes fora do dicionário recusados
- [ ] 5.2 Criar os cinco tipos de gráfico, com valores em tabela, verificando em imagem nos dois temas e em 940 px
- [ ] 5.3 Criar a orientação sobre escolhas e verificar com testes cada comentário
- [ ] 5.4 Criar painéis com filtro comum e verificar em e2e o limite de seis e a permanência após reabrir
- [ ] 5.5 Escrever 15 desafios de análise e verificar por teste que os números das explicações conferem com as bases
- [ ] 5.6 Verificar em e2e montar um gráfico só com o teclado e concluir um desafio
- [ ] 5.7 Descrever o ambiente no guia do usuário, com imagem

## 6. XP, tempo e evolução

- [ ] 6.1 Conceder XP e registrar atividade, verificando com testes limite diário, repetição, solução vista e consulta livre
- [ ] 6.2 Contar o tempo dos ambientes e mostrá-lo em Evolução, verificando em e2e que não se mistura às trilhas SQL e BI

## 7. Verificação integrada e entrega

- [ ] 7.1 Subir a versão para 0.3.0 e atualizar changelog, roadmap, README, imagens e licenças das dependências, conferindo os links
- [ ] 7.2 Rodar `npm run check` e `npm run test:e2e` sem falhas
- [ ] 7.3 Gerar os executáveis, comparar o tamanho com a 0.2.0 e repetir o e2e no app empacotado
- [ ] 7.4 Abrir o portátil 0.3.0 com dados da 0.1 e da 0.2 e verificar que tudo foi preservado
- [ ] 7.5 Instalar a 0.3.0 sobre a 0.2.0, abrir pelos atalhos e desinstalar, verificando que os dados permanecem

## Workflow follow-up

- Abrir pull request para a `main`, com aprovação da pessoa responsável pelo projeto.
- Arquivar a mudança depois da aprovação.
- Publicar a versão 0.3.0 somente com autorização.
