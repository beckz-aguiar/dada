# Arquitetura

```text
electron/main.cjs      janela, segurança, diálogos de arquivo
electron/storage.cjs   gravação em disco (sem Electron, testável)
electron/preload.cjs   ponte mínima: window.dada
        │
src/store/             estado (Zustand), esquema dos dados (Zod), transições
src/domain/            regras puras: correção, sessão, variações, XP, sequência, FSRS, mapa, tempo, evolução
src/content/           trilhas, variações e bases de treino, validadas nos testes
src/features/          telas
src/widgets/           visuais interativos
src/ui/                peças comuns, marca e ícones
```

A dependência só desce: telas usam o estado, o estado usa o domínio, o domínio não usa ninguém.

## Caminho de uma lição

1. `LessonPage` mostra a explicação e monta a lista de exercícios.
2. `Session` corrige com `isCorrect` e devolve ao fim da fila o que foi errado.
3. Ao terminar, `finish()` em `store/progress.ts` recebe os dados e a hora e devolve dados novos: XP, sequência, agenda e conquistas de uma vez.
4. O estado muda e, 300 ms depois, é gravado. Se a janela fechar antes, a gravação é feita na hora.

## Caminho de uma variação

1. `buildPractice`, em `domain/variation.ts`, escolhe as variações das lições concluídas. Cada lição entra ao menos uma vez, e o restante segue o peso das dificuldades.
2. `build` sorteia os valores, faz as contas e preenche os textos. As contas passam pelo leitor de `domain/formula.ts` e **nunca são executadas como código**. O sorteio entra por parâmetro.
3. O resultado é um exercício comum, então `Session` e `isCorrect` são os mesmos das lições.
4. `finish()` atualiza o desempenho por lição e o XP do dia, sem tocar na agenda de revisão.

## Bases de treino

`scripts/bases.mjs` gera os CSV com semente fixa, e eles ficam versionados em `src/content/bases/<id>/`. O dicionário é o `<id>.yaml` ao lado. O dicionário vai no código principal, e cada CSV vira um arquivo separado, lido só quando alguém abre a tabela. Os testes carregam tudo no SQLite que vem no Node e executam as consultas do dicionário.

## Dados

Um arquivo, `dada.json`, com o esquema em `src/store/schema.ts`.

| Situação | Onde fica |
|---|---|
| Instalado | `%APPDATA%\Dada\dados` |
| Portátil | `DadaDados`, ao lado do executável |
| Portátil em pasta sem permissão de escrita | `%APPDATA%\Dada\dados` |
| Testes | O caminho em `DADA_DATA_DIR` |

- A gravação vai para um arquivo temporário e só então substitui o atual. O anterior vira `dada.anterior.json`.
- Um arquivo que não abre ou não segue o esquema é renomeado para `dada.corrompido-<hora>.json`, e o anterior assume.
- O esquema está na versão 3. Dados das versões 1 e 2 são convertidos por `parseData`, um passo de cada vez, tanto ao abrir quanto ao restaurar uma cópia. Antes de gravar num formato mais novo, `storage.cjs` guarda o arquivo antigo com o número dele, como `dada.v2.json`; se a cópia falhar, nada é substituído. O Dada 0.1 lê só o formato 1, e o 0.2, até o 2. O guia do usuário explica como voltar.
- As variações guardam só dois números por lição em `practice`, com peso maior para o recente, e o XP do dia em `practiceXp`.
- O tempo fica em `study`, em segundos por dia e origem (id da trilha, `revisao`, `cartoes` ou `mapas`). `useStudyTime` colhe os sinais da tela e `domain/study.ts` decide o que conta. O acumulado vai ao estado a cada 30 s, ao sair da tela e ao fechar a janela.
- Conceitos aprendidos não são gravados: saem de `lessons[id].firstAt` e do conteúdo, em `domain/evolution.ts`.
- O progresso aponta para `id-da-lição/id-do-exercício`. Por isso **ids publicados não mudam**. Se um exercício sair do conteúdo, a agenda dele é ignorada.

## Segurança

- Interface sem Node.js: `contextIsolation`, `sandbox` e `nodeIntegration: false`.
- A ponte expõe só ler, salvar, exportar, importar e informações do app. O processo principal confere a origem de cada pedido.
- Navegação, novas janelas, permissões e qualquer requisição de rede são bloqueadas no app empacotado.
- Texto do conteúdo e da pessoa é sempre renderizado como texto, nunca como HTML.

## Testes

| Comando | Cobre |
|---|---|
| `npm test` | Regras, gravação em disco, consistência de todo o conteúdo, 200 sorteios de cada variação, bases de treino e contas dos visuais |
| `npm run spec` | Formato das specs |
| `npm run test:e2e` | App real: jornada completa, isolamento, cartões, mapas, bases de treino, variações das dez trilhas e todas as lições com todos os exercícios resolvidos. Salva imagens em `test-results/` |

Para testar um executável: `$env:DADA_EXE="release\win-unpacked\Dada.exe"; npm run test:e2e`.
