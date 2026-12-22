# Guia de desenvolvimento

## Preparar

Instale o Node.js 24 e rode `npm install`. Depois, `npm run python` baixa e confere os arquivos do Python, cerca de 30 MB, uma vez só. É o único passo que usa a internet além do `npm install`. Por fim, `npm run dev` abre o app com recarga automática. Para não misturar com seus dados reais, aponte outra pasta:

```powershell
$env:DADA_DATA_DIR = "$env:TEMP\dada-dev"; npm run dev
```

## Fazer uma mudança

O ciclo com specs está em [SDD.md](SDD.md): propor, validar, implementar, verificar, arquivar.

| Quero... | Onde mexer |
|---|---|
| Corrigir texto ou acrescentar exercício | `src/content/trilhas/`, veja o [guia de conteúdo](GUIA-DE-CONTEUDO.md) |
| Escrever variações ou mudar uma base de treino | `src/content/variacoes/` ou `scripts/bases.mjs`, veja o [guia de conteúdo](GUIA-DE-CONTEUDO.md) |
| Criar um desafio de SQL | `src/content/desafios-sql/`, veja o [guia de conteúdo](GUIA-DE-CONTEUDO.md) |
| Criar um desafio de gráficos | `src/content/desafios-graficos/`, veja o [guia de conteúdo](GUIA-DE-CONTEUDO.md) |
| Criar um desafio de Python | `src/content/desafios-python/`, veja o [guia de conteúdo](GUIA-DE-CONTEUDO.md) |
| Mudar a orientação sobre gráficos | `advice`, em `src/domain/chart.ts`, com um caso em `tests/chart.test.ts` |
| Explicar um erro de SQL em português | `explainError`, em `src/domain/sql.ts`, com um caso em `tests/sql.test.ts` |
| Explicar um erro de Python em português | `explainPython`, em `src/domain/python.ts`, com um caso em `tests/python-cell.test.ts` |
| Criar um visual interativo | Componente em `src/widgets/`, nome em `WIDGETS` (`src/domain/content.ts`) e em `REGISTRY` (`src/widgets/index.tsx`). O TypeScript acusa se faltar um |
| Criar um formato de exercício | Esquema em `content.ts`, correção em `exercise.ts`, entrada em `ExerciseInput.tsx`, caso no teste e em `tests/e2e.mjs` |
| Mudar XP, energia ou conquista | `src/domain/gamification.ts` |
| Guardar um dado novo | `src/store/schema.ts`. Suba `version` e converta a versão antiga em `parseData`. Sem isso, dados existentes serão recusados |

## Convenções

- Interface, conteúdo e documentação em português. Nomes no código em inglês.
- Cores vêm das variáveis em `src/styles.css`, com par claro e escuro. Veja [MARCA.md](MARCA.md).
- Todo visual tem um `Readout`, que diz em texto o que mudou.
- Data e sorteio entram por parâmetro no domínio.

## Publicar uma versão

1. Atualize `version` no `package.json` e o `CHANGELOG.md`.
2. `npm run check`, depois `npm run test:e2e`. Para investigar uma parte só: `npm run test:e2e -- jornada`.
3. `npm run dist`.
4. Teste o empacotado: `$env:DADA_EXE="release\win-unpacked\Dada.exe"; npm run test:e2e`.
5. Abra o portátil numa pasta limpa e confira se `DadaDados` aparece ao lado.
6. Confira o instalador: instalar, abrir pelo atalho e desinstalar.

`npm run icon` recria os ícones a partir do símbolo em `src/ui/brand-paths.js` (rode `npm run build` antes).

## Problemas comuns

- **O build diz que os arquivos do Python não estão prontos**: rode `npm run python`.
- **O Vitest não encontra nenhum teste**: o terminal está com a letra do disco em minúscula. Entre na pasta de novo com a letra maiúscula, como em `E:\`.
- **`npm run dev` diz que a porta 5199 está em uso**: outra instância está aberta. Feche-a.
- **O app não abre uma segunda janela**: é proposital, para duas cópias não gravarem no mesmo arquivo.
- **Teste de conteúdo falha com `received null`**: o YAML lê `NULL`, `~` e vazio como nulo. Use aspas: `'NULL'`.
