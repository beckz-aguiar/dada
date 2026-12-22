# Design

## Context

Projeto pessoal, desenvolvido no Windows, sem servidor. O conteúdo precisa crescer sem depender de quem programa a interface.

## Goals / Non-Goals

**Goals:**
- Um único código que gera instalador e portátil.
- Regras testáveis sem abrir janela.
- Trilha nova escrita só em YAML.

**Non-Goals:**
- Executar SQL ou Python digitado pela pessoa nesta versão.
- Usar IA em tempo de execução.

## Decisions

- **Electron em vez de Tauri.** O Tauri gera arquivo menor, mas exige Rust e as ferramentas de C++ e depende do WebView2 da máquina. O Electron leva o próprio navegador e o electron-builder já produz os dois formatos. Ver `docs/adr/0001-electron.md`.
- **Conteúdo em YAML validado por Zod.** YAML acomoda blocos de código sem escapes e é familiar para quem trabalha com dados. A validação roda nos testes, antes de empacotar.
- **FSRS em vez de SM-2.** Melhor previsão de esquecimento nas comparações públicas, com biblioteca mantida. O mesmo agendador cuida de exercícios e cartões. Ver `docs/adr/0003-fsrs.md`.
- **Um arquivo JSON por pessoa em vez de SQLite.** O volume é pequeno e evita módulo nativo. A gravação é atômica e guarda a versão anterior.
- **Portátil grava ao lado do executável.** É o que se espera ao levar o programa num pen drive. Sem permissão de escrita, usa a pasta padrão do usuário.

## Risks / Trade-offs

- [Executável com mais de 80 MB] → aceito em troca de não exigir Rust nem WebView2.
- [Sem assinatura digital, o SmartScreen avisa] → documentado no guia; assinar é item do roadmap.
- [Conteúdo pode envelhecer, sobretudo ferramentas] → cada trilha traz a data de revisão.
