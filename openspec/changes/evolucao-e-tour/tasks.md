# Tasks

## 1. Dados e migração

- [x] 1.1 Criar o esquema 2 e a conversão da versão 1, verificando com testes que progresso, cartões, mapas e ajustes são preservados e que `firstAt` e `tourDone` seguem o design
- [x] 1.2 Aceitar cópias da versão 1 em "Restaurar cópia" e verificar com teste de cópia válida e inválida
- [x] 1.3 Guardar `dada.v1.json` antes da primeira gravação e verificar com testes que uma cópia existente não é sobrescrita e que a falha na cópia impede a substituição do original
- [x] 1.4 Registrar `firstAt` em `finish()` e verificar com teste que refazer a lição não o altera
- [x] 1.5 Documentar formato, cópia e retorno à 0.1 em `docs/ARQUITETURA.md` e no guia do usuário, conferindo o procedimento de retorno com o executável 0.1.0

## 2. Tempo de estudo

- [x] 2.1 Criar a regra pura de contagem e verificar com testes foco, inatividade, suspensão, virada do dia e relógio alterado
- [x] 2.2 Ligar a contagem às telas de estudo e à edição de mapas, verificando em e2e que o tempo é gravado ao sair no meio e ao fechar a janela
- [x] 2.3 Verificar em e2e que Hoje, Perfil, Evolução e as listas não somam tempo

## 3. Evolução

- [x] 3.1 Criar os cálculos por dia, semana e mês e verificar com testes semana de segunda a domingo, virada de mês e ano, lição refeita e período sem registro
- [x] 3.2 Criar a tela com períodos, resumo, gráfico, conceitos e estado vazio, verificando em e2e a troca de período e a abertura de um conceito
- [x] 3.3 Criar o calendário e verificar em e2e a seleção de um dia pelo teclado
- [x] 3.4 Criar o progresso por trilha e verificar com dados semeados os números e o atalho
- [x] 3.5 Validar as cores dos gráficos nos dois temas com o validador de paleta e conferir as telas em imagem
- [x] 3.6 Tirar do Perfil os números e o gráfico movidos e verificar que nível, conquistas, ajustes e dados continuam lá
- [x] 3.7 Incluir a aba na barra e verificar em e2e que tudo cabe em 940, 1000, 1101, 1180, 1240 e 1280 px, com os números mais largos
- [x] 3.8 Descrever Evolução e a contagem do tempo no guia do usuário e conferir com a tela

## 4. Organização das trilhas

- [x] 4.1 Criar a classificação por situação e verificar com testes trilha não iniciada, em andamento e concluída, e a ordem por estudo recente
- [x] 4.2 Criar filtros e favoritas e verificar em e2e quantidades, filtro vazio e favorita mantida após reabrir
- [x] 4.3 Descrever filtros e favoritas no guia do usuário e conferir com a tela

## 5. Tour e objetivo

- [x] 5.1 Criar `src/content/objetivos.yaml` com esquema, verificar com teste que as trilhas citadas existem e explicar o arquivo no guia de conteúdo
- [x] 5.2 Usar o objetivo na sugestão de Hoje e verificar com testes objetivo escolhido, não escolhido e trilha em andamento
- [x] 5.3 Criar o tour e verificar em e2e primeira abertura, avançar, voltar, pular com Esc, fechar no meio e não reabrir depois
- [x] 5.4 Incluir "Rever tour" e a escolha do objetivo no Perfil e verificar em e2e que rever não altera dados
- [x] 5.5 Descrever o tour no guia do usuário e conferir com a tela

## 6. Verificação integrada e entrega

- [x] 6.1 Subir a versão para 0.2.0 e atualizar changelog, roadmap, README e imagens, conferindo os links
- [x] 6.2 Rodar `npm run check` e `npm run test:e2e` sem falhas
- [x] 6.3 Gerar os executáveis e repetir o e2e no app empacotado
- [x] 6.4 Abrir o portátil 0.2.0 com uma cópia de dados da 0.1.0 e verificar que tudo foi preservado
- [x] 6.5 Instalar a 0.2.0 sobre a 0.1.0, abrir pelo atalho e desinstalar, verificando que os dados permanecem

## Workflow follow-up

- Abrir pull request para a `main`, com aprovação da pessoa responsável pelo projeto.
- Arquivar a mudança depois da aprovação.
- Publicar a versão 0.2.0 somente com autorização.
