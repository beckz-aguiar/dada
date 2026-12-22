# ADR 0001: Electron para o aplicativo desktop

**Status:** aceita em 2026-12-22

**Contexto.** O programa precisa ser instalável e portátil no Windows, com interface rica e animada, e fácil de manter por uma pessoa.

**Decisão.** Electron com electron-builder, alvos `nsis` e `portable`.

**Alternativas.** O Tauri gera arquivos bem menores, mas exige Rust e as ferramentas de C++, depende do WebView2 da máquina e não tem alvo portátil pronto. Python com interface web embutida repetiria o empacotamento de dois ambientes.

**Consequências.** O executável é grande e usa mais memória. Em troca, a interface se comporta igual em qualquer Windows e os dois formatos saem de um comando. É preciso acompanhar as versões do Electron, que mantém suporte às três mais recentes.
