# Proposal

## Why

Conceitos de dados se perdem quando não são usados: quem vive de BI esquece Git, quem faz pipeline esquece estatística. Cursos longos não servem para manutenção e aplicativos de perguntas costumam cobrar sem explicar. Falta um lugar que explique de forma visual, cobre em sessões curtas e traga o assunto de volta na hora certa.

## What Changes

- Aplicativo desktop para Windows, distribuído como instalador e como executável portátil.
- Dez trilhas, de fundamentos e SQL até engenharia de dados, BI, Power BI, Git/GitHub, Python, estatística, ciência de dados e machine learning.
- Lições com explicação visual interativa seguida de exercícios de sete formatos.
- Gamificação: XP, nível, sequência de dias, energia, meta diária e conquistas.
- Revisão espaçada (FSRS) para exercícios já vistos e para cartões da pessoa.
- Editor de baralhos e cartões personalizados.
- Editor de mapas mentais, com geração automática a partir de uma trilha.

Fora do escopo desta mudança: conta e sincronização, ranking entre pessoas, tutor com IA, importação de PDF, macOS e Linux.

## Capabilities

### New Capabilities
- `trilhas-e-licoes`: catálogo de trilhas, desbloqueio, exercícios e conclusão de lição.
- `explicacoes-interativas`: explicação visual e manipulável dos conceitos.
- `gamificacao`: XP, nível, sequência, energia, meta diária e conquistas.
- `revisao-espacada`: agenda de revisão de exercícios e cartões.
- `cartoes-de-estudo`: baralhos e cartões personalizados.
- `mapas-mentais`: criação, edição e geração de mapas.
- `dados-locais`: persistência, cópia de segurança e restauração.
- `distribuicao-desktop`: instalador, versão portátil e isolamento da janela.

### Modified Capabilities

## Impact

Projeto novo. Cria `electron/`, `src/`, `tests/`, `scripts/` e `docs/`. Dependências principais: Electron, React, ts-fsrs e React Flow.
