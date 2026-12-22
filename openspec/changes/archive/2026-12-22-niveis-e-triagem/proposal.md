# Proposal

## Why

Toda trilha começa no mesmo ponto para todo mundo. Quem nunca viu o assunto encontra uma primeira lição densa, e quem já trabalha com ele precisa percorrer o que sabe para chegar ao que falta. A revisão de conteúdo de dezembro de 2026 mostrou o primeiro lado do problema: as lições usavam termos, como API e JSON, sem tê-los apresentado.

## What Changes

- **Níveis por trilha**: as lições passam a ser agrupadas em Iniciante, Básico, Intermediário e Avançado. O nível é da trilha, não da pessoa, que pode ser avançada em SQL e iniciante em Estatística.
- **Triagem opcional** antes de começar uma trilha: até 12 perguntas, com "Não sei" em todas, que terminam assim que aparece o ponto de partida. Quem nunca viu o assunto começa do início com um clique.
- **Sugestão, não bloqueio**: a pessoa aceita o ponto sugerido ou escolhe outro, e pode mudar depois. A triagem não gasta energia, não dá XP e não altera revisões.
- **Lições dispensadas**: o que vem antes do ponto de partida fica aberto e marcado como dispensado, sem contar como estudado.
- **15 lições novas** em Fundamentos de dados, SQL e Python para dados, que passam de três para oito lições cada, com duas por nível.
- **Nada do que estava aberto se fecha**: quem já estudou essas trilhas mantém lições abertas, trilhas concluídas e desafios, e vê as lições novas como novidade.
- **Novo formato dos dados salvos**, com conversão automática e cópia do original.

Fora do escopo:
- Níveis e triagem nas outras sete trilhas. Elas continuam como estão até terem lições suficientes.
- Um nível geral da pessoa, certificado ou comparação com outras pessoas.
- Triagem que mude o conteúdo das lições ou que use IA.
- Mudanças no nível de XP, no nível dos desafios de SQL e de gráficos ou nos treinos.
- Escolher o ponto de partida durante o tour.

## Capabilities

### New Capabilities
- `niveis-e-triagem`: níveis das trilhas, triagem opcional, ponto de partida e lições dispensadas.

### Modified Capabilities
- `trilhas-e-licoes`: progresso, desbloqueio, conclusão e desafio passam a considerar lições dispensadas e lições acrescentadas depois.
- `evolucao`: o progresso por trilha mostra as dispensadas separadas das concluídas.
- `mapas-mentais`: trilhas com níveis geram um mapa por nível.
- `dados-locais`: a conversão de dados passa a cobrir a versão 0.3.

## Impact

- **Conteúdo**: 15 lições, com ao menos 75 exercícios e 45 variações, e 36 perguntas de triagem. Lições atuais das três trilhas são reagrupadas, e explicações que passam para as novas lições são encurtadas nas antigas. Nenhum id publicado muda.
- **Dados**: `src/store/schema.ts` passa à versão 4, com migração a partir das versões 1, 2 e 3. A 0.3 não abrirá dados convertidos.
- **Regras**: novo módulo de triagem em `src/domain`; desbloqueio, conclusão e próxima lição em `src/store/progress.ts`.
- **Telas**: página da trilha, nova tela de triagem, cartões de trilha, Hoje, Biblioteca, Evolução e mapa gerado de trilhas maiores.
- **Testes e documentação**: conteúdo, migração, ponta a ponta, guias, arquitetura, princípios, roadmap e changelog.
- **Roadmap**: Git e Python passam para a 0.5, e as versões seguintes avançam uma posição.
- Nenhuma dependência nova e nenhum acesso à rede.
