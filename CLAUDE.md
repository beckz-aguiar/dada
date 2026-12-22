# Dada

App Electron + React + TypeScript para estudar dados. Interface e documentação em português do Brasil.

- Comportamento atual: `openspec/specs/`. Mudança de comportamento começa por uma proposta (`/openspec-propose`), não pelo código.
- Princípios inegociáveis: `docs/PRINCIPIOS.md`. Camadas: `docs/ARQUITETURA.md`.
- Conteúdo das trilhas: `src/content/trilhas/*.yaml`. Regras: `docs/GUIA-DE-CONTEUDO.md`.
- `src/domain` é puro: sem React, sem `Date.now()` implícito. Receba `now` por parâmetro.
- Nunca mude o `id` de lição ou exercício já publicado: o progresso das pessoas aponta para ele.
- Mudou o formato de `src/store/schema.ts`? Suba `version` e escreva a migração.
- Antes de concluir: `npm run check` e, se mexeu em tela, `npm run test:e2e`.
