# ADR 0005: SQLite em processo separado para treinar SQL

**Status:** aceita em 2026-12-22

**Contexto.** A pessoa precisa escrever SQL de verdade, sem instalar banco nem usar internet. A interface roda isolada, sem Node.js, e a consulta pode ser qualquer uma, até uma que nunca termina.

**Decisão.** Usar `sql.js`, que é o SQLite compilado para WebAssembly, dentro de um Web Worker. Motor e worker vão embutidos no código, porque a página local não pode buscar arquivos avulsos. O editor é o CodeMirror 6.

**Alternativas.**
- DuckDB tem funções mais próximas dos bancos analíticos, mas é muito maior, e as bases têm até 10 mil linhas.
- O SQLite do Node, no processo principal, exigiria abrir a ponte de segurança para SQL livre. Uma consulta sem fim travaria a janela.
- Um campo de texto comum evitaria o editor, mas sem cores, numeração de linhas nem sugestão de nomes.

**Consequências.** O ambiente soma cerca de 1,5 MB, lido só ao entrar nele. Uma consulta sem fim é interrompida encerrando o worker, e a cópia de treino volta ao original. O SQLite difere de outros bancos, sobretudo em datas e na divisão de inteiros. Por isso há avisos na tela e mensagens para as funções mais comuns de outros bancos. Usamos as funções padrão do SQLite, com `useOldExtensionFunctions: false`, porque o `sql.js` traz versões próprias de algumas delas que deixarão de existir.

O ADR 0004 continua valendo: os dados da pessoa ficam no arquivo JSON, e este SQLite guarda só a cópia de treino, na memória.
