# Arquitetura

```text
electron/main.cjs      janela, segurança, diálogos de arquivo
electron/storage.cjs   gravação em disco (sem Electron, testável)
electron/preload.cjs   ponte mínima: window.dada
        │
src/store/             estado (Zustand), esquema dos dados (Zod), transições
src/domain/            regras puras: correção, sessão, XP, sequência, FSRS, mapa
src/content/trilhas/   conteúdo em YAML, validado nos testes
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
- O progresso aponta para `id-da-lição/id-do-exercício`. Por isso **ids publicados não mudam**. Se um exercício sair do conteúdo, a agenda dele é ignorada.

## Segurança

- Interface sem Node.js: `contextIsolation`, `sandbox` e `nodeIntegration: false`.
- A ponte expõe só ler, salvar, exportar, importar e informações do app. O processo principal confere a origem de cada pedido.
- Navegação, novas janelas, permissões e qualquer requisição de rede são bloqueadas no app empacotado.
- Texto do conteúdo e da pessoa é sempre renderizado como texto, nunca como HTML.

## Testes

| Comando | Cobre |
|---|---|
| `npm test` | Regras, gravação em disco, consistência de todo o conteúdo e contas dos visuais |
| `npm run spec` | Formato das specs |
| `npm run test:e2e` | App real: jornada completa, isolamento, cartões, mapas, e todas as lições com todos os exercícios resolvidos. Salva imagens em `test-results/` |

Para testar um executável: `$env:DADA_EXE="release\win-unpacked\Dada.exe"; npm run test:e2e`.
