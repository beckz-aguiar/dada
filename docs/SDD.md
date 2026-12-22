# Spec-Driven Development no Dada

**Decisão:** usamos [OpenSpec](https://github.com/Fission-AI/OpenSpec).

SDD é escrever e combinar o comportamento esperado antes do código, e manter essa descrição viva. Com agentes de IA isso pesa mais: a spec vira a memória do projeto entre uma conversa e outra.

## Comparação (pesquisa de dezembro de 2026)

| Opção | Como é | Ponto forte | Por que sim ou não aqui |
|---|---|---|---|
| **OpenSpec** | CLI em Node. Specs vigentes separadas das mudanças em andamento | Cada mudança registra só a diferença e é incorporada ao final | **Escolhido.** Leve, funciona com Claude Code e instala por npm, como o resto do projeto |
| **GitHub Spec Kit** | CLI em Python. Constituição, especificação, plano e tarefas | Muito adotado e recomendado para projeto novo | Bom candidato, mas gera mais arquivos por mudança e exige outra linguagem no ambiente |
| **BMAD** | Vários papéis de IA: análise, produto, arquitetura | Produto grande, com várias pessoas | Cerimônia demais para uma pessoa |
| **Kiro** | Ambiente de desenvolvimento próprio, da AWS | Specs integradas ao editor | Obrigaria a trocar de editor |

O ponto decisivo: o Dada vai crescer por muitas mudanças pequenas, como uma trilha, um visual ou um formato de exercício. O OpenSpec foi feito em torno da mudança. Do Spec Kit aproveitamos a ideia de constituição, em [PRINCIPIOS.md](PRINCIPIOS.md).

Limites desta comparação: ela se baseia em artigos e documentação. Só o OpenSpec foi instalado e usado aqui.

## Como fica no projeto

```text
openspec/
  config.yaml          contexto e regras que todo artefato recebe
  specs/<capacidade>/  o que o sistema faz hoje
  changes/<mudança>/   proposta, design, tarefas e diferenças
  changes/archive/     mudanças concluídas
```

## O ciclo

1. **Propor**: `/openspec-propose "exportar mapa como imagem"`. Leia e ajuste `proposal.md` e os cenários. É a hora mais barata de mudar de ideia.
2. **Validar**: `npm run spec`.
3. **Implementar**: `/openspec-apply-change`. As tarefas são marcadas em `tasks.md`.
4. **Verificar**: `npm run check` e `npm run test:e2e`.
5. **Arquivar**: `/openspec-archive-change`. As diferenças entram em `openspec/specs/`.

Para pensar antes de propor, use `/openspec-explore`.

**Precisa de spec:** muda o que a pessoa vê ou faz, ou o formato dos dados salvos. **Não precisa:** corrigir texto, acrescentar exercício no formato existente, refatorar ou corrigir algo que já contraria a spec.

## Fontes

- [Spec Kit vs BMAD vs OpenSpec (DEV)](https://dev.to/willtorber/spec-kit-vs-bmad-vs-openspec-choosing-an-sdd-framework-in-2026-d3j)
- [Comparação spec-compare](https://github.com/cameronsjo/spec-compare)
- [Ferramentas de SDD em 2026 (MarkTechPost)](https://www.marktechpost.com/2026/05/08/9-best-ai-tools-for-spec-driven-development-in-2026-kiro-bmad-gsd-and-more-compare/)
- [OpenSpec no Technology Radar](https://www.thoughtworks.com/radar/tools/openspec)
- [Conceitos do OpenSpec](https://github.com/Fission-AI/OpenSpec/blob/main/docs/concepts.md)
