# Tasks

## 1. Dados e progresso

- [x] 1.1 Criar o esquema 4 e a conversão das versões 1, 2 e 3, verificando com testes trilha não iniciada, em andamento e concluída, cópia `dada.v3.json` e restauração de cópias antigas
- [x] 1.2 Mudar desbloqueio, conclusão, trilha seguinte e próxima lição, verificando com testes lição nova antes, no meio e depois do ponto atual, sem que nada aberto se feche
- [x] 1.3 Limitar o desafio a 16 exercícios, verificando com testes trilhas de três, quatro e oito lições e a presença de todas
- [x] 1.4 Atualizar arquitetura e procedimento de retorno no guia do usuário, conferindo-o com o portátil 0.3.0

## 2. Níveis e regra da triagem

- [x] 2.1 Acrescentar `level` à lição e o formato das perguntas de triagem, verificando com testes ordem dos níveis, duas perguntas por lição, quatro opções e nenhum enunciado repetido de exercícios ou variações
- [x] 2.2 Criar a regra da triagem e verificar com testes erro em cada nível, "Não sei", tudo certo, limite de 12 perguntas e o último nível nunca dispensado
- [x] 2.3 Incluir as perguntas de triagem na verificação de termos e explicar níveis e triagem no guia de conteúdo e no princípio 2, validando os exemplos com o esquema

## 3. Fundamentos de dados

- [x] 3.1 Escrever as cinco lições novas, com visual, conceitos, exercícios e variações, e encurtar as retomadas nas antigas, verificadas pelos testes de conteúdo
- [x] 3.2 Escrever as 12 perguntas de triagem, verificadas pelos testes de conteúdo e por uma leitura contra as lições
- [x] 3.3 Ver todos os passos e perguntas novos em imagem, conferindo texto cortado e marcação crua

## 4. Telas

- [x] 4.1 Mostrar níveis, lições dispensadas e progresso na página e nos cartões de trilha, verificando em imagem nos dois temas, em 940 px, e com as trilhas sem níveis inalteradas
- [x] 4.2 Criar a oferta, a triagem e o resultado, verificando em e2e "Nunca vi isso", escolha direta, sugestão aceita e trocada, saída no meio e uso só pelo teclado
- [x] 4.3 Permitir refazer a triagem e mudar o ponto de partida, verificando em e2e que concluídas e abertas permanecem e que energia, XP, sequência e revisões não mudam
- [x] 4.4 Ajustar Hoje, Biblioteca e Evolução, verificando em e2e a lição sugerida, as dispensadas fora dos conceitos aprendidos e o tempo da triagem somado à trilha
- [x] 4.5 Indicar lições novas em trilha concluída e verificar em e2e com dados da 0.3
- [x] 4.6 Conferir em imagem o mapa gerado de uma trilha com oito lições e, se não estiver legível, gerar por nível
- [x] 4.7 Descrever níveis e triagem no guia do usuário, com imagem
- [x] 4.8 Apresentar Fundamentos completa à pessoa responsável antes de escrever as outras duas trilhas

## 5. SQL e Python

- [x] 5.1 Escrever as cinco lições novas de SQL, com exercícios e variações, executando as consultas dos exemplos no motor de SQL do projeto quando ele aceitar a sintaxe
- [x] 5.2 Escrever as cinco lições novas de Python, com exercícios e variações, executando os exemplos de código e registrando as versões usadas
- [x] 5.3 Escrever as 24 perguntas de triagem das duas trilhas, verificadas pelos testes de conteúdo e por uma leitura contra as lições
- [x] 5.4 Ver todos os passos e perguntas novos em imagem, conferindo texto cortado e marcação crua

## 6. Verificação integrada e entrega

- [ ] 6.1 Subir a versão para 0.4.0 e atualizar changelog, roadmap, README e imagens, conferindo os links
- [ ] 6.2 Rodar `npm run check` e `npm run test:e2e` sem falhas, com a varredura cobrindo as 46 lições
- [ ] 6.3 Gerar os executáveis, comparar o tamanho com a 0.3.0 e repetir o e2e no app empacotado
- [ ] 6.4 Abrir o portátil 0.4.0 com dados da 0.1, da 0.2 e da 0.3 e verificar que tudo foi preservado
- [ ] 6.5 Instalar a 0.4.0 sobre a 0.3.0, abrir pelos atalhos e desinstalar, verificando que os dados permanecem

## Workflow follow-up

- Abrir pull request para a `main`, com aprovação da pessoa responsável pelo projeto.
- Arquivar a mudança depois da aprovação.
- Publicar a versão 0.4.0 somente com autorização.
