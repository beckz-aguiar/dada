# Proposal

## Why

Quem conclui uma trilha só pode repetir os mesmos 159 exercícios, e com o tempo decora a resposta em vez de praticar. O Dada também pergunta sobre SQL e gráficos, mas não oferece um lugar para escrever uma consulta ou montar um painel com dados. O catálogo de lições é curto, cerca de 3 horas, então praticar é o que mantém o programa útil depois dele.

## What Changes

- **Aba "Treinos"** no lugar de "Exercícios", reunindo a revisão, que continua em primeiro lugar, as variações e os ambientes de prática.
- **Continuar treinando** em cada trilha: exercícios que mudam de números, nomes e situação a cada sessão, com mais presença do que a pessoa mais erra.
- **Três bases fictícias**: Loja, Streaming e Hospital, com dicionário de dados e problemas propositais de qualidade.
- **Ambiente de SQL**: editor, consultas livres nas bases e desafios corrigidos pelo resultado.
- **Ambiente de gráficos**: montar gráficos e painéis com campos, medidas e filtros, e desafios de análise de negócio.
- **XP, tempo de estudo e dia ativo** passam a considerar os treinos.
- **Novo formato dos dados salvos**, com conversão automática e cópia do original.

Fora do escopo:
- Ambientes de Git e de Python (0.4). As bases já nascem em um formato que eles poderão usar.
- Plano da semana (0.5).
- Importar bases da pessoa ou conectar a bancos de verdade.
- Imitar a tela do Power BI, escrever DAX ou exportar painéis para outras ferramentas.
- Comparar dialetos de SQL. O ambiente usa SQLite e avisa onde ele difere.
- Correção ou geração de exercícios por IA.

## Capabilities

### New Capabilities
- `treino-de-variacoes`: aba Treinos e prática contínua das trilhas com exercícios que variam.
- `bases-de-treino`: bases fictícias, com dicionário e problemas de qualidade conhecidos.
- `treino-de-sql`: consultas livres e desafios de SQL sobre as bases.
- `treino-de-graficos`: construção de gráficos e painéis e desafios de análise.

### Modified Capabilities
- `evolucao`: tempo e dia ativo passam a incluir os treinos.
- `gamificacao`: XP para treinos, sem recompensa por repetir o que já foi resolvido.
- `tour-inicial`: o passo de exercícios passa a apresentar Treinos.
- `dados-locais`: a conversão passa a cobrir também os dados da 0.2.

## Impact

- **Dependências novas**: `sql.js` (SQLite, licença MIT) e CodeMirror 6 (editor, MIT), embutidas. No protótipo, somaram cerca de 1,4 MB.
- **Dados**: `src/store/schema.ts` passa à versão 3, com migração a partir das versões 1 e 2. A 0.2 não abrirá dados convertidos.
- **Conteúdo**: variações para as 31 lições, três bases, 30 desafios de SQL e 15 de análise. É a maior parte do trabalho.
- **Regras**: novos módulos de variação, comparação de resultados e consulta de gráfico em `src/domain`.
- **Telas**: `App`, `Review`, `Trails` e as novas telas de treino. A barra continua com sete abas.
- **Testes e documentação**: ponta a ponta, guias do usuário e de conteúdo, arquitetura, uma decisão registrada em `docs/adr/`, roadmap e changelog.
- Nenhum acesso à rede e nenhum id publicado alterado.
