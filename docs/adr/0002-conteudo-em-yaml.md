# ADR 0002: conteúdo em YAML

**Status:** aceita em 2026-12-22

**Contexto.** O valor do Dada está no conteúdo, que deve crescer sem depender de quem programa.

**Decisão.** Uma trilha por arquivo YAML, com esquema Zod verificado nos testes e conversão para JavaScript no build.

**Alternativas.** JSON é ruim para blocos de código e não aceita comentários. Markdown com marcações próprias exigiria um interpretador. TypeScript afastaria quem não programa.

**Consequências.** YAML tem armadilhas, como `NULL` sem aspas virar nulo. O teste de conteúdo as pega e o guia as lista. Trilha nova exige gerar uma versão nova do app.
