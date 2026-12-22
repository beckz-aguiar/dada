# Tasks

## 1. Dados e migração

- [ ] 1.1 Criar o esquema 3 e a conversão das versões 1 e 2, verificando com testes que tudo é preservado e que o plano começa nulo
- [ ] 1.2 Verificar com testes que `dada.v2.json` é criado, que cópias da 0.1 e da 0.2 podem ser restauradas e que falha na cópia impede a substituição
- [ ] 1.3 Atualizar `docs/ARQUITETURA.md` e o procedimento de retorno no guia do usuário, conferindo-o com o portátil 0.2.0

## 2. Relações entre trilhas

- [ ] 2.1 Criar `src/content/relacoes.yaml` para as dez trilhas, com esquema e teste de ids, ciclos e motivos
- [ ] 2.2 Explicar o arquivo no guia de conteúdo e validar o exemplo com o esquema
- [ ] 2.3 Apresentar a lista de relações à pessoa responsável pelo projeto e registrar a aprovação ou os ajustes

## 3. Regra da sugestão

- [ ] 3.1 Calcular a duração das lições e o ritmo pessoal, verificando com testes o mínimo de três lições, repetições e limites
- [ ] 3.2 Criar a sugestão da semana e verificar com testes cada cenário de distribuição, intercalação, base, revisão, dia reservado e fim do conteúdo
- [ ] 3.3 Verificar com teste, para várias combinações de trilhas, dias e tempos, que a ordem das lições é respeitada, que os limites valem e que o resultado se repete
- [ ] 3.4 Criar mover, trocar, acrescentar, remover, refazer e redistribuir, verificando com testes que itens ajustados e feitos permanecem
- [ ] 3.5 Marcar itens em `finish()` e verificar com testes lição adiantada, revisão, desafio e cartões
- [ ] 3.6 Preparar a semana nova e verificar com testes virada de semana e de ano, plano desativado e semanas antigas intactas

## 4. Telas

- [ ] 4.1 Criar a escolha de trilhas, dias e tempo, com a oferta da trilha de base, verificando em e2e a criação e os casos incompletos
- [ ] 4.2 Criar a semana com itens, motivos e durações, verificando em e2e e em imagem nos dois temas e em 940 px
- [ ] 4.3 Criar os ajustes e verificar em e2e mover por arraste e pelo teclado, trocar, acrescentar, remover, reservar dia e refazer
- [ ] 4.4 Criar a oferta de redistribuição e verificar em e2e aceitar e recusar, com texto neutro
- [ ] 4.5 Mostrar o plano em Hoje e verificar em e2e dia com itens, dia livre, início de item e tela sem plano igual à atual
- [ ] 4.6 Citar o plano no passo de trilhas do tour e verificar em e2e que ele continua com sete passos
- [ ] 4.7 Descrever o plano no guia do usuário, com imagem, e conferir com a tela

## 5. Verificação integrada e entrega

- [ ] 5.1 Subir a versão para 0.3.0 e atualizar changelog, roadmap e README, conferindo os links
- [ ] 5.2 Rodar `npm run check` e `npm run test:e2e` sem falhas
- [ ] 5.3 Gerar os executáveis e repetir o e2e no app empacotado
- [ ] 5.4 Abrir o portátil 0.3.0 com dados da 0.1 e da 0.2 e verificar que tudo foi preservado
- [ ] 5.5 Instalar a 0.3.0 sobre a 0.2.0, abrir pelos atalhos e desinstalar, verificando que os dados permanecem

## Workflow follow-up

- Abrir pull request para a `main`, com aprovação da pessoa responsável pelo projeto.
- Arquivar a mudança depois da aprovação.
- Publicar a versão 0.3.0 somente com autorização.
