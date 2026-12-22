# Tasks

## 1. Cargos e assuntos

- [x] 1.1 Comparar descrições públicas de vagas de Analista de BI e Engenharia de Analytics nas três senioridades e registrar assuntos e pesos, com as fontes consultadas
- [x] 1.2 Apresentar a lista à pessoa responsável pelo projeto e registrar a aprovação ou os ajustes
- [x] 1.3 Criar o esquema de cargos e assuntos, verificando com teste ids, ligações existentes e dependências sem ciclo
- [x] 1.4 Escrever os dois cargos e os assuntos, com resumo para os que não têm lição, e verificar com o teste de conteúdo
- [x] 1.5 Explicar os arquivos no guia de conteúdo e validar o exemplo com o esquema

## 2. Dados e preparo

- [x] 2.1 Criar o formato 6 e a conversão dos anteriores, verificando com testes que tudo é preservado, que `dada.v5.json` é criado e que cópias da 0.1 à 0.5 podem ser restauradas
- [x] 2.2 Criar o reconhecimento da descrição e verificar com testes acentos, limites de palavra, trechos e texto sem termos
- [x] 2.3 Criar a montagem do preparo e verificar com testes prioridade, base, lição feita, etapa pulada, data próxima, data passada e assunto sem lição
- [x] 2.4 Criar o formulário e a lista de vagas, verificando em e2e cadastro, sugestão, edição, segunda vaga, exclusão e que a descrição não é gravada
- [x] 2.5 Criar a tela do preparo e verificar em e2e abrir lição fechada, abrir treino, pular e refazer, com imagem nos dois temas e em 940 px
- [x] 2.6 Criar Minhas histórias e verificar em e2e criar, editar, excluir e consultar
- [x] 2.7 Atualizar arquitetura e guia do usuário e conferir com as telas

## 3. Simulação

- [x] 3.1 Criar o esquema de perguntas e casos, verificando com teste ids, assuntos existentes e ausência de dados pessoais, e a montagem da simulação e verificar com testes cargo, senioridade, requisitos, repetição, esgotamento e rodada única
- [x] 3.2 Criar o andamento e o relatório no domínio e verificar com testes os dois ritmos, tempo, "Não sei", continuação, pouca amostra e pergunta removida
- [x] 3.3 Criar as rodadas de conversa, conceitos e caso, verificando em e2e resposta falada, escrita, aprofundamento e autoavaliação
- [x] 3.4 Ligar a prática aos ambientes existentes e verificar em e2e SQL, Python e gráfico, e que a lista de treinos não muda
- [x] 3.5 Criar o tempo e verificar em e2e ocultar, pausar, desligar e esgotar, sem anúncio repetido no leitor de tela
- [x] 3.6 Criar o relatório e a comparação e verificar em e2e as ações sugeridas, a retomada e a releitura
- [x] 3.7 Integrar tempo, dia ativo e XP e verificar com testes a primeira e a segunda simulação do dia e a energia zerada
- [x] 3.8 Avisar na exportação e na importação e verificar em e2e a cópia com e sem entrevistas
- [x] 3.9 Registrar a exceção em `docs/PRINCIPIOS.md` e descrever a simulação no guia do usuário, com imagem

## 4. Perguntas de Analista de BI

- [x] 4.1 Escrever as perguntas de conversa comuns aos dois cargos e verificar com o teste de conteúdo
- [x] 4.2 Escrever conceitos e casos de BI para Júnior, Pleno e Sênior, conferindo cada resposta em fonte oficial e o mínimo por combinação em teste
- [x] 4.3 Fazer uma simulação completa por senioridade no app, corrigir o que não fizer sentido e apresentar à pessoa responsável pelo projeto

## 5. Perguntas de Engenharia de Analytics

- [ ] 5.1 Escrever conceitos e casos para Júnior, Pleno e Sênior, incluindo dbt, conferindo cada resposta em fonte oficial e o mínimo por combinação em teste
- [ ] 5.2 Fazer uma simulação completa por senioridade no app, corrigir o que não fizer sentido e apresentar à pessoa responsável pelo projeto

## 6. Verificação integrada e entrega

- [ ] 6.1 Verificar em teste que três simulações seguidas não repetem pergunta aberta em nenhuma combinação
- [ ] 6.2 Percorrer cadastro, preparo e simulação só com o teclado e verificar rótulos, foco e contraste
- [ ] 6.3 Subir a versão e atualizar changelog, roadmap e README, conferindo os links
- [ ] 6.4 Rodar `npm run check` e `npm run test:e2e` sem falhas
- [ ] 6.5 Gerar os executáveis e repetir o e2e no app empacotado
- [ ] 6.6 Abrir o portátil com dados da 0.1 à 0.5 e verificar que tudo foi preservado
- [ ] 6.7 Instalar sobre a 0.5.0, abrir pelos atalhos e desinstalar, verificando que os dados permanecem

## Workflow follow-up

- Abrir pull request para a `main`, com aprovação da pessoa responsável pelo projeto.
- Publicar somente com autorização.
