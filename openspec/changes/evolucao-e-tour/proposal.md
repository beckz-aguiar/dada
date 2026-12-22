# Proposal

## Why

Quem estuda no Dada não consegue ver a própria evolução: o tempo de estudo não é registrado, não há conceitos aprendidos por período e "Minhas trilhas" mistura o que a pessoa começou com o que nunca abriu. Quem abre o programa pela primeira vez também não recebe apresentação das ferramentas. O tempo vem primeiro porque só pode ser contado a partir da versão que o registrar.

## What Changes

- **Aba Evolução**, com tempo de estudo, dias ativos, lições e conceitos aprendidos por dia, semana ou mês, calendário de atividade e progresso por trilha.
- **Registro do tempo de estudo**, que pausa quando a pessoa sai da janela ou fica parada.
- **Organização das trilhas**: filtros Todas, Em andamento, Favoritas e Concluídas, com opção de favoritar.
- **Tour de primeiro uso**, curto e pulável, que pergunta o objetivo e sugere por onde começar. Pode ser revisto pelo Perfil.
- **Perfil mais enxuto**: números de estudo e gráfico de XP passam para Evolução. Nível, conquistas, ajustes e dados continuam no Perfil.
- **Novo formato dos dados salvos**, com conversão automática e cópia do arquivo original.

Fora do escopo:
- Novas trilhas, ligações entre conceitos, mapa do conhecimento e visão por cargo (versões 0.3 e 0.4).
- Metas de tempo, lembretes e notificações.
- Exportar relatório de evolução.
- Recuperar o tempo estudado antes desta versão, porque ele nunca foi registrado.
- Teste de nivelamento: o objetivo sugere uma trilha, mas não avalia o que a pessoa já sabe.

## Capabilities

### New Capabilities
- `evolucao`: registro do tempo de estudo e visão do progresso por período e por trilha.
- `tour-inicial`: apresentação do programa no primeiro uso e escolha do objetivo de estudo.

### Modified Capabilities
- `trilhas-e-licoes`: acrescenta filtros por situação e trilhas favoritas.
- `dados-locais`: acrescenta a conversão segura de dados de uma versão anterior.
- `identidade-e-tema`: a navegação principal passa a exigir que todas as seções caibam em qualquer largura permitida.

## Impact

- **Dados**: `src/store/schema.ts` passa à versão 2, com migração. `electron/storage.cjs` guarda a cópia do arquivo original.
- **Regras**: novo módulo de evolução em `src/domain`; `src/store/progress.ts` registra a primeira conclusão de cada lição.
- **Conteúdo**: novo arquivo com os objetivos e a ordem sugerida de trilhas.
- **Telas**: `App`, `Home`, `Trails`, `Profile` e as telas de estudo, além das novas Evolução e tour.
- **Testes e documentação**: jornada de ponta a ponta, guia do usuário, guia de conteúdo, arquitetura, roadmap e changelog.
- Nenhuma dependência nova, nenhum acesso à rede e nenhum id de lição ou exercício alterado.
