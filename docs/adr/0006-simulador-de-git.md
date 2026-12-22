# ADR 0006: simulador próprio para treinar Git

**Status:** aceita em 2026-12-22

**Contexto.** A pessoa precisa praticar commit, push, conflito e pull request sem instalar nada, sem conta, sem internet e sem risco para arquivos de verdade. Metade do treino acontece fora do Git: a colega que envia antes, a revisão que pede mudança, a branch protegida.

**Decisão.** Escrever um simulador em `src/domain/git/`, sem dependência nova. O repositório é um valor imutável, e cada comando recebe esse valor e a hora e devolve outro, junto da resposta. A lista de comandos é fechada, e o texto digitado nunca chega ao sistema.

**Alternativas.**
- `isomorphic-git` traria um sistema de arquivos e o formato interno do Git, mas não o GitHub, os colegas nem as explicações, que são a maior parte do trabalho.
- O Git instalado no computador não existe para muita gente, e agiria sobre pastas reais.

**Consequências.** As regras são testadas sem abrir tela, e desfazer ou recomeçar é trocar de valor. Em troca, o simulador pode responder diferente do Git. Para conter isso, `scripts/git-casos.mjs` executa junções e roteiros no Git real e grava o resultado em `tests/git-casos.json`, e `tests/git-real.test.ts` exige o mesmo do simulador. Assim os testes não dependem de Git instalado.

Ficam de fora `rebase`, `reset`, `stash` e `tag`. Um comando real fora da lista recebe uma resposta que diz isso, e não a de erro de digitação. O repositório tem limite de 200 commits, 20 arquivos e 200 KB, porque vai inteiro para o arquivo de dados.
