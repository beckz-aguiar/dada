# Proposal

> Adiada para a versão 0.7, depois dos treinos (0.3 e 0.5), dos níveis (0.4) e do modo entrevista (0.6). Antes de implementar, revisar: níveis e lições dispensadas, treinos como item da semana, número do esquema e das versões citadas, nome da aba Treinos e a parte de `dados-locais` e `tour-inicial`, que terá mudado.

## Why

O Dada mostra o que a pessoa já estudou, mas não ajuda a decidir o que estudar em cada dia. Quem segue mais de uma trilha precisa montar essa ordem de cabeça, sem saber o que é base de quê nem quando encaixar as revisões. A versão 0.2 criou o que faltava para sugerir uma semana: objetivo, favoritas e tempo de estudo.

## What Changes

- **Plano da semana**, dentro de "Minhas trilhas": a pessoa escolhe trilhas, dias e tempo por dia, e recebe uma semana distribuída de segunda a domingo.
- **Sugestão com motivo**: intercala até três trilhas, coloca a base antes do avançado, aproxima teoria e prática e reserva tempo para revisões. Cada item diz por que está ali.
- **Ajuste livre**: mover, trocar, acrescentar e remover itens, com mouse ou teclado, e reservar um dia da semana para uma trilha.
- **Hoje** mostra o que está planejado, com um botão para começar.
- **Dia perdido sem punição**: o Dada oferece redistribuir o que ficou, sem marcar atraso.
- **Relações entre trilhas** (o que é base e o que combina) passam a fazer parte do conteúdo.
- **Novo formato dos dados salvos**, com conversão automática e cópia do original.

Fora do escopo:
- Horário do dia, lembretes e notificações.
- Integração com Google Agenda, Outlook ou exportação de calendário.
- Planejar várias semanas à frente ou definir data para concluir uma trilha.
- Comparar planejado e realizado em Evolução.
- Novas trilhas e ligações entre conceitos (0.4).
- Sugestão por IA.

## Capabilities

### New Capabilities
- `plano-de-estudos`: plano semanal sugerido e ajustável, com relações entre trilhas e acompanhamento do que foi feito.

### Modified Capabilities
- `tour-inicial`: a sugestão de Hoje passa a dar prioridade ao que está planejado para o dia.
- `dados-locais`: a conversão de dados passa a cobrir também a versão 0.2.

## Impact

- **Dados**: `src/store/schema.ts` passa à versão 3, com migração a partir das versões 1 e 2. A 0.2 não abrirá dados convertidos.
- **Regras**: novo módulo de plano em `src/domain`; `finish()` marca o item planejado como feito.
- **Conteúdo**: novo arquivo com as relações entre as dez trilhas, validado por teste.
- **Telas**: `Trails`, `Home` e a nova tela do plano. A barra superior continua com sete abas.
- **Testes e documentação**: ponta a ponta, guia do usuário, guia de conteúdo, arquitetura, roadmap e changelog.
- Nenhuma dependência nova, nenhum acesso à rede e nenhum id publicado alterado.
