# ADR 0007: Pyodide para praticar Python

**Status:** aceita em 2026-12-22

**Contexto.** A pessoa precisa escrever Python com pandas e gráficos sem instalar nada e sem internet. O código é livre, então pode nunca terminar, tentar usar a rede ou procurar arquivos.

**Decisão.** Usar o Pyodide 314.0.8, que é o Python 3.14 compilado para WebAssembly, em um Web Worker. Acompanham pandas 3.0, NumPy 2.4, matplotlib 3.10 e o que eles precisam: 13 pacotes.

- Os arquivos ficam na pasta de recursos do programa e chegam por um endereço interno, `dada-python://app/`, que só lê e só entrega os nomes de uma lista fechada.
- `npm run python` baixa os pacotes e confere o SHA-256 de cada um. O build para se algum faltar ou estiver diferente. A pasta `python/` não vai para o Git.
- O matplotlib só é carregado quando o código desenha.

**Alternativas.**
- Distribuir o Python do Windows daria ao código acesso ao computador inteiro.
- Usar o Python instalado não serve a quem não tem, e o resultado mudaria conforme a versão.

**Isolamento.** Numa página local, o Chromium do Electron deixa qualquer script ler arquivos do computador por `file:`. O Python alcança essa função. Por isso `electron/requests.cjs` recusa todo pedido fora da pasta da interface, além da internet. O teste de ponta a ponta tenta ler o `dada.json`, um arquivo do Windows, a rede e nomes fora da lista.

**Medidas.** Pacotes gerados em 2026-12-22, no mesmo computador, com quatro aberturas de cada um, alternadas. A versão instalada foi medida pela pasta que o instalador copia.

| | 0.4.0 | Com Python |
|---|---|---|
| Instalador | 114,4 MB | 137,0 MB |
| Portátil | 104,2 MB | 126,6 MB |
| Espaço depois de instalar | 315 MB | 345 MB |
| Abrir a versão instalada | 0,3 a 0,6 s | 0,3 a 0,4 s |
| Abrir o portátil | 7,0 a 7,3 s | 7,8 a 8,0 s |
| Entrar no Python e ver a primeira célula | | cerca de 6 s |
| Primeiro gráfico | | 2,9 s |
| Células seguintes, em uma base do Dada | | menos de 0,1 s |

**Diferenças para as lições.** Os exemplos da trilha foram conferidos com Python 3.11 e pandas 2.2. Executados também aqui, dão os mesmos valores. Muda o seguinte:

- O tipo de uma coluna de texto aparece como `str`, e não `object`.
- Datas são guardadas em microssegundos (`datetime64[us]`), e não em nanossegundos.
- Texto ocupa menos memória. Para 1 milhão de siglas são 27 MB, e não 59 MB. A lição de desempenho mostra os dois números.
- O erro de `merge` com chave repetida também lista as repetidas.

**Consequências.** O programa fica cerca de 20% maior. Parar uma célula encerra o worker, e as variáveis se perdem. Não dá para instalar outras bibliotecas. Atualizar o Pyodide muda a versão do pandas, e os exemplos precisam ser conferidos de novo.
