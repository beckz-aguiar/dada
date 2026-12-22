# ADR 0004: um arquivo JSON em vez de banco de dados

**Status:** aceita em 2026-12-22

**Contexto.** São dados de uma pessoa: progresso, cartões e mapas. A ordem de grandeza é de centenas de KB.

**Decisão.** Um arquivo JSON, validado na leitura e gravado de forma atômica, com a versão anterior preservada.

**Alternativas.** SQLite daria consulta e gravação parcial, mas traz módulo nativo para empacotar e nenhuma consulta daqui precisa dele.

**Consequências.** A cópia de segurança é o próprio arquivo e qualquer pessoa consegue abri-lo. O arquivo inteiro é regravado a cada mudança. Reavaliar se passar de alguns MB, por exemplo ao guardar imagens ou histórico completo de respostas.
