# Design

## Context

Motivação em `proposal.md`. O que condiciona a solução:

- A interface roda isolada, sem Node.js e sem rede, aberta como arquivo local. Nesse modo, a página não consegue buscar arquivos avulsos.
- O SQL já resolve edição de código, execução em worker, interrupção, desafios, dicas e solução vista. O CodeMirror já está no programa.
- A lição `github-branches` tem um desenho simples de commits, com duas branches fixas. Ele continua como está.
- As trilhas tiveram os exemplos conferidos em Python 3.11 e pandas 2.2.

Protótipo do Python feito fora do projeto, no Electron 45, com isolamento, sandbox e rede bloqueada. Tempos de uma única execução, nesta máquina:

| Verificação | Resultado |
|---|---|
| Python pronto | 1,9 s |
| pandas importado, desde o início | 5,4 s |
| Ler 10 mil linhas e agrupar | 35 ms |
| Primeiro gráfico, com a carga do matplotlib | 2,7 s |
| Acesso à internet pelo código | bloqueado |
| Laço sem fim | encerrado, com a janela respondendo |
| Tamanho em disco | 31 MB: 13,5 do Python, 7,9 do pandas e 9,6 do matplotlib |
| Tamanho comprimido | cerca de 22,5 MB |

Falta provar no aplicativo real: o pacote instalado, o portátil e um computador mais lento.

## Goals / Non-Goals

**Goals:**
- Git como regra pura, testável sem tela.
- Python com o mesmo isolamento do SQL.
- Missões e desafios em YAML, sem mudar componente.
- Partes independentes: a de Git pode ser publicada sozinha se a de Python atrasar.

**Non-Goals:**
- Reproduzir toda mensagem ou todo caso do Git.
- Um notebook compatível com o Jupyter.

## Decisions

### Simulador próprio de Git, no domínio
`src/domain/git/` guarda o repositório como um valor imutável: arquivos, preparo, commits, branches, remoto e pull requests. Cada comando é uma função que recebe o repositório e a hora e devolve outro repositório e a resposta. O identificador do commit sai do conteúdo, então é repetível em teste.

Alternativas descartadas: `isomorphic-git`, que traria um sistema de arquivos e o formato interno do Git, mas não o GitHub, os colegas nem as explicações; e o Git instalado, que muita gente não tem e que agiria sobre pastas reais.

### Lista fechada de comandos
| Grupo | Comandos |
|---|---|
| Consultar | `status`, `log` (`--oneline`, `--graph`), `diff` (`--staged`) |
| Gravar | `add`, `commit -m`, `restore` (`--staged`), `revert` |
| Branches | `branch`, `switch` (`-c`), `checkout` (só para branches), `merge` (`--no-ff`, `--abort`) |
| Remoto | `clone`, `fetch`, `pull`, `push` (`-u`) |
| Arquivos | `ls`, `cat` |

O texto passa por um leitor próprio e nunca chega ao sistema. Um comando real fora da lista recebe resposta própria. `rebase` fica de fora porque reescrever histórico pede um desenho e explicações próprios. `.gitignore` aceita nome, `*.ext` e `pasta/`.

### Merge por linhas
O merge compara cada arquivo com a versão em comum, linha a linha. Mudanças separadas entram juntas; mudanças sobrepostas ou vizinhas viram conflito, como no Git. A mesma função atende `pull`, `revert` e o merge do pull request. Com mais de um ancestral possível, usa-se o mais recente, o que basta para repositórios pequenos. Os testes comparam os resultados com o Git real em casos preparados, e os casos ficam gravados para que os testes não dependam dele.

### Tela do Git
Arquivos e editor, desenho do histórico e terminal, com o GitHub simulado em outra aba, sempre marcado como simulação. O visual não imita a marca do GitHub. O desenho é SVG próprio, com lista equivalente em texto. Os botões escrevem o comando no terminal, para que ninguém dependa deles para sempre.

### Missões como conteúdo
`src/content/missoes-git/*.yaml` traz contexto, estado inicial, ações dos colegas, regras do remoto, objetivos, dicas e solução em comandos. Um objetivo é uma condição de uma lista fechada, como "a branch X contém o arquivo Y com este trecho" ou "não há marcas de conflito". O teste executa cada solução, exige que todos os objetivos sejam cumpridos e que o estado inicial não os cumpra.

São quatro missões por nível:

| Nível | Assuntos |
|---|---|
| 1 | primeiro commit; separar duas mudanças; ignorar a base de clientes; desfazer uma edição |
| 2 | branch e merge; trazer o trabalho do colega; envio recusado; abrir um pull request |
| 3 | conflito em uma regra de negócio; revisão que pede correção; reverter um commit publicado; senha enviada |

Na senha, trocar a chave acontece fora do Git. A missão pede essa decisão em uma pergunta, além de retirar o arquivo.

### Python com Pyodide
É o CPython compilado para WebAssembly, com pandas e matplotlib prontos. Alternativas descartadas: distribuir o Python do Windows, que daria ao código acesso ao computador inteiro; e usar o Python instalado, que muita gente não tem e que varia de versão.

### Arquivos do Python por um endereço interno
Os arquivos ficam fora do pacote principal, em uma pasta de recursos. O processo principal registra o esquema `dada-python`, que só lê e só entrega nomes de uma lista fechada. O bloqueio de rede passa a aceitar esse esquema e nada mais. Embutir tudo no código, como no SQL, aumentaria o volume em um terço e o deixaria inteiro na memória.

### Preparação do projeto
O núcleo vem do pacote `pyodide` do npm. `scripts/python.mjs` baixa os 13 pacotes restantes, confere o SHA-256 de cada um e os guarda em uma pasta ignorada pelo Git. O build falha com uma mensagem clara se faltar algum. Assim o repositório não recebe 31 MB de binários, e a internet só é usada por quem compila.

### Execução em worker
Um worker por notebook aberto. Parar, ou passar de 30 segundos, encerra o worker e cria outro. O Pyodide permite interromper sem perder variáveis, mas isso exige memória compartilhada, indisponível em página local. Por isso a tela avisa da perda e oferece executar as células anteriores.

O matplotlib só é carregado quando o código o importa. O worker devolve dados, nunca HTML: tabelas são desenhadas pela interface, e gráficos chegam como imagem SVG, exibida como figura, sem executar nada.

### Correção em Python
O desafio pede que o resultado fique em uma variável, `resposta`. O código das células roda em um ambiente novo, em uma pasta à parte com os arquivos originais, e a solução roda em outro. Tudo acontece no mesmo processo, então conferir é rápido e não apaga as variáveis do notebook. A comparação aceita número, texto, lista e tabela, com tolerância para decimais. A ordem só conta quando o desafio declara, e o índice, quando guarda uma das colunas pedidas. Os testes executam as 15 soluções no mesmo Pyodide, pelo Node.

### XP e atividade
Missões e desafios seguem a regra atual dos desafios: 10, 15 ou 20 XP na primeira solução, conforme o nível, e nada se a solução foi vista antes. Treino livre soma tempo, sem XP nem dia ativo.

### Dados
Esquema 5, com campos novos:

| Campo | Conteúdo |
|---|---|
| `repo` | repositório do treino livre, ou nulo |
| `notebooks` | nome, base, data e células, sem resultados |

Missões e desafios usam `solved`, com ids únicos entre todos os ambientes, garantidos por teste. As origens de tempo são `treino-git` e `treino-python`. O repositório tem limite de 200 commits, 20 arquivos e 200 KB. A migração é aditiva, e a cópia automática cria `dada.v4.json`. O esquema 5 nasce completo na Parte 1, para que não mude no meio da versão.

## Risks / Trade-offs

- [Simulador responder diferente do Git] → lista fechada, casos comparados com o Git real e aviso de que é uma simulação.
- [Programa 20% maior] → matplotlib é quase metade do acréscimo, mas é o que se usa no trabalho. O tamanho real é medido antes de escrever os desafios.
- [Portátil mais lento para abrir, porque se extrai a cada vez] → medir contra a 0.4.0 logo no começo da Parte 2 e apresentar o número antes de seguir.
- [Primeira célula demora alguns segundos] → o preparo começa ao entrar, e a pessoa já pode escrever.
- [pandas 3.0 difere do 2.2 citado nas lições] → executar os exemplos das lições no notebook. Se algum divergir, apresentar a diferença antes de mudar o conteúdo.
- [Código que esgota a memória] → o worker cai sozinho, e o notebook se recupera com o texto preservado.
- [Notebooks aumentam o arquivo de dados] → só o texto é guardado, sem resultados.
- [Licenças diferentes] → incluir as de Pyodide, Python e dos 13 pacotes em `LICENCAS.md`, com teste de presença.

## Migration Plan

1. Fazer a Parte 1 e parar para avaliação.
2. Fazer o começo da Parte 2, com o pacote real, e parar para decidir com os números.
3. Publicar a 0.5.0 com autorização. A conversão acontece na primeira abertura.
4. Para voltar: fechar o Dada, guardar o `dada.json` atual e renomear `dada.v4.json` para `dada.json`.
